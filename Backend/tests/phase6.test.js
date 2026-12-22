require("dotenv").config({ path: "Backend/.env.test" });

const assert = require("node:assert/strict");

const BASE_URL = "http://127.0.0.1:5000/api";

let founderCookie = "";
let pipelineId;
let followUpId;

async function request(path, method = "GET", body, cookie = founderCookie) {
    const headers = {};

    if (body) headers["Content-Type"] = "application/json";
    if (cookie) headers.Cookie = cookie;

    const response = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
    });

    const data = await response.json().catch(() => ({}));

    return {
    status: response.status,
    data,
    headers: response.headers
};
}

async function test(name, fn) {
    await fn();
    console.log(`PASS: ${name}`);
}

async function main() {
    try {
        const login = await request(
            "/auth/login",
            "POST",
            {
                email: process.env.FOUNDER_EMAIL,
                password: process.env.FOUNDER_PASSWORD
            },
            ""
        );

        assert.equal(login.status, 200, "Founder login failed");

       const setCookie = login.headers.get("set-cookie");

if (setCookie) {
    founderCookie = setCookie.split(";")[0];
} else {
    throw new Error(
        "Login response did not contain a Set-Cookie header."
    );
}

        await test("Founder login", async () => {
            assert.ok(founderCookie);
        });

        const startupId = process.env.TEST_STARTUP_ID;
        assert.ok(startupId, "TEST_STARTUP_ID missing in .env.test");

        const pipeline = await request(
            `/crm/startups/${startupId}/pipeline`,
            "POST",
            {
                investor_name: "Phase 6 Test Investor",
                investor_email: "phase6-test@example.com",
                firm_name: "SFITS Test Fund",
                expected_amount: 250000,
                stage: "Identified",
                notes: "Automated Phase 6 test"
            }
        );

        assert.ok(
            pipeline.status === 200 || pipeline.status === 201,
            `Pipeline creation failed: ${JSON.stringify(pipeline.data)}`
        );

        pipelineId =
            pipeline.data.pipeline_id ||
            pipeline.data.pipeline?.pipeline_id ||
            pipeline.data.data?.pipeline_id;

        assert.ok(pipelineId, "Could not find pipeline_id in response");

        await test("Create investor pipeline entry", async () => {
            assert.ok(pipelineId);
        });

        const followUp = await request(
            `/crm/pipeline/${pipelineId}/follow-ups`,
            "POST",
            {
                title: "Phase 6 Test Follow-up",
                activity_type: "Call",
                due_date: "2026-12-22 10:00:00",
                notes: "Automated follow-up test"
            }
        );

        assert.ok(
            followUp.status === 200 || followUp.status === 201,
            `Follow-up creation failed: ${JSON.stringify(followUp.data)}`
        );

        followUpId =
            followUp.data.follow_up_id ||
            followUp.data.followUp?.follow_up_id ||
            followUp.data.data?.follow_up_id;

        assert.ok(followUpId, "Could not find follow_up_id in response");

        await test("Create follow-up", async () => {
            assert.ok(followUpId);
        });

        const pipelineList = await request(
            `/crm/startups/${startupId}/pipeline`
        );

        assert.equal(pipelineList.status, 200);

        await test("View investor pipeline", async () => {
            assert.equal(pipelineList.status, 200);
        });

        const updatePipeline = await request(
            `/crm/pipeline/${pipelineId}`,
            "PATCH",
            { stage: "Contacted" }
        );

        assert.equal(updatePipeline.status, 200);

        await test("Update pipeline entry", async () => {
            assert.equal(updatePipeline.status, 200);
        });

        const updateFollowUp = await request(
            `/crm/follow-ups/${followUpId}`,
            "PATCH",
            { status: "Completed" }
        );

        assert.equal(updateFollowUp.status, 200);

        await test("Update follow-up", async () => {
            assert.equal(updateFollowUp.status, 200);
        });

        console.log("\nPHASE 6 TESTS PASSED");
    } catch (error) {
        console.error("\nPHASE 6 TEST FAILED:", error.message);
        process.exitCode = 1;
    }
}

main();