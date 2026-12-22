
const assert = require("node:assert/strict");

const BASE_URL = "http://127.0.0.1:5000";

async function login(email, password) {
    const response = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    assert.equal(response.status, 200, "Login failed");

    const cookie = response.headers.get("set-cookie");
    assert.ok(cookie, "Authentication cookie missing");

    return cookie.split(";")[0];
}

async function request(path, cookie, method = "GET") {
    const response = await fetch(`${BASE_URL}${path}`, {
        method,
        headers: { Cookie: cookie }
    });

    const data = await response.json();

    return { status: response.status, data };
}

async function test() {
    // Founder tests
    const founderCookie = await login(
        process.env.FOUNDER_EMAIL,
        process.env.FOUNDER_PASSWORD
    );

    console.log("PASS: Founder login");

    const founderDashboard = await request(
        "/api/dashboard/founder",
        founderCookie
    );

    assert.equal(founderDashboard.status, 200);
    assert.equal(founderDashboard.data.success, true);
    assert.ok(founderDashboard.data.data.funding);
    assert.ok(founderDashboard.data.data.commitments);

    console.log("PASS: Founder dashboard");

    const founderNotifications = await request(
        "/api/notifications",
        founderCookie
    );

    assert.equal(founderNotifications.status, 200);
    assert.ok(Array.isArray(founderNotifications.data.data));

    console.log("PASS: Founder notifications");

    const founderCount = await request(
        "/api/notifications/unread-count",
        founderCookie
    );

    assert.equal(founderCount.status, 200);
    assert.ok(
        Number.isInteger(founderCount.data.data.unread_count)
    );

    console.log("PASS: Founder unread notification count");

    // Investor tests
    const investorCookie = await login(
        process.env.INVESTOR_EMAIL,
        process.env.INVESTOR_PASSWORD
    );

    console.log("PASS: Investor login");

    const investorDashboard = await request(
        "/api/dashboard/investor",
        investorCookie
    );

    assert.equal(investorDashboard.status, 200);
    assert.equal(investorDashboard.data.success, true);
    assert.ok(investorDashboard.data.data.summary);
    assert.ok(Array.isArray(investorDashboard.data.data.investments));

    console.log("PASS: Investor dashboard");

    const investorNotifications = await request(
        "/api/notifications",
        investorCookie
    );

    assert.equal(investorNotifications.status, 200);
    assert.ok(Array.isArray(investorNotifications.data.data));

    console.log("PASS: Investor notifications");

    // Role protection
    const wrongRole = await request(
        "/api/dashboard/founder",
        investorCookie
    );

    assert.equal(wrongRole.status, 403);

    console.log("PASS: Dashboard role protection");

    console.log("\nPHASE 7 API TESTS PASSED");
}

test().catch(error => {
    console.error("\nPHASE 7 TEST FAILED:", error.message);
    process.exitCode = 1;
});
