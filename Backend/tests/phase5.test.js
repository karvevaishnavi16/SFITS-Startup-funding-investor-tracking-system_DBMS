const assert = require("node:assert/strict");

const BASE_URL = "http://127.0.0.1:5000/api";


// Reusable function for sending API requests
async function request(path, method = "GET", body, cookie) {

    const headers = {};

    if (body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    if (cookie) {
        headers.Cookie = cookie;
    }

    const response = await fetch(BASE_URL + path, {
        method,
        headers,
        body: body === undefined
            ? undefined
            : JSON.stringify(body)
    });

    const result = await response.json();

    return {
        status: response.status,
        result,
        cookie: response.headers
            .get("set-cookie")?.split(";")[0]
    };
}


// Login and retrieve authentication cookie
async function login(email, password) {

    const response = await request(
        "/auth/login",
        "POST",
        { email, password }
    );

    assert.equal(response.status, 200, "Login failed");
    assert.ok(response.cookie, "Authentication cookie missing");

    return response.cookie;
}


// ================= AUTOMATED TESTS =================

async function runTests() {

    const startupId = Number(process.env.TEST_STARTUP_ID);
    const roundId = Number(process.env.TEST_ROUND_ID);

    assert.ok(startupId > 0 && roundId > 0);

    const founderCookie = await login(
        process.env.FOUNDER_EMAIL,
        process.env.FOUNDER_PASSWORD
    );

    console.log("PASS: Founder login");

    const investorCookie = await login(
        process.env.INVESTOR_EMAIL,
        process.env.INVESTOR_PASSWORD
    );

    console.log("PASS: Investor login");


    // Test investor commitments
    const commitments = await request(
        "/investors/commitments",
        "GET",
        undefined,
        investorCookie
    );

    assert.equal(commitments.status, 200);

    console.log("PASS: Investor commitments");


    // Find this investor's commitment for the test round
    const commitment = commitments.result.data.find(c =>
        Number(c.round_id) === roundId &&
        ["Pending", "Confirmed"].includes(c.status)
    );

    assert.ok(commitment, "No suitable commitment found");


    // Test founder commitments
    const roundPath =
        `/startups/${startupId}/rounds/${roundId}`;

    const founderCommitments = await request(
        `${roundPath}/commitments`,
        "GET",
        undefined,
        founderCookie
    );

    assert.equal(founderCommitments.status, 200);

    assert.ok(founderCommitments.result.data.some(c =>
        c.commitment_id === commitment.commitment_id
    ));

    console.log("PASS: Founder commitments");


    // Test role-based security
    const unauthorized = await request(
        `${roundPath}/commitments`,
        "GET",
        undefined,
        investorCookie
    );

    assert.equal(unauthorized.status, 403);

    console.log("PASS: Role-based access control");


    // Confirm pending commitment
    const confirmPath =
        `${roundPath}/commitments/${commitment.commitment_id}/confirm`;

    if (commitment.status === "Pending") {

        const confirmation = await request(
            confirmPath,
            "PATCH",
            undefined,
            founderCookie
        );

        assert.equal(
            confirmation.status,
            200,
            confirmation.result.message
        );

        console.log("PASS: Commitment confirmation");

    } else {

        console.log("SKIP: Commitment already confirmed");
    }


    // Prevent duplicate confirmation
    const duplicate = await request(
        confirmPath,
        "PATCH",
        undefined,
        founderCookie
    );

    assert.equal(duplicate.status, 409);

    console.log("PASS: Duplicate confirmation prevented");


    // Verify current cap table
    const capTable = await request(
        `/startups/${startupId}/cap-table`,
        "GET",
        undefined,
        founderCookie
    );

    assert.equal(capTable.status, 200);

    const totalEquity = capTable.result.data.reduce(
        (sum, row) =>
            sum + Math.round(Number(row.equity_percentage) * 100),
        0
    );

    assert.equal(totalEquity, 10000);

    console.log("PASS: Total equity equals 100%");
    console.table(capTable.result.data);


    // Verify equity history
    const history = await request(
        `/startups/${startupId}/equity-history`,
        "GET",
        undefined,
        founderCookie
    );

    assert.equal(history.status, 200);

    console.log("PASS: Equity history");


    // Verify investment creation
    const investments = await request(
        "/investors/investments",
        "GET",
        undefined,
        investorCookie
    );

    assert.equal(investments.status, 200);

    assert.ok(investments.result.data.some(inv =>
        Number(inv.round_id) === roundId &&
        Number(inv.amount_invested) === Number(commitment.amount)
    ));

    console.log("PASS: Investment record exists");

    console.log("\nALL PHASE 5 SMOKE TESTS PASSED");
}


runTests().catch(error => {
    console.error("TEST FAILED:", error.message);
    process.exitCode = 1;
});