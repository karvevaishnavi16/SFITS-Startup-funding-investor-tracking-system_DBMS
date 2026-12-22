// Convert calculation errors into controlled API errors
function equityError(message) {
    const error = new Error(message);
    error.code = "EQUITY_RULE";
    throw error;
}


// Identify each stakeholder uniquely
function stakeholderKey(row) {

    return row.founder_id !== null
        ? `F-${row.founder_id}`
        : `I-${row.investor_id}`;
}


// Allocate equity in hundredths of a percentage
function allocateEquity(parts, denominator) {

    let allocated = 0;

    for (const part of parts) {

        part.points = Number(part.numerator / denominator);
        part.remainder = part.numerator % denominator;

        allocated += part.points;
    }

    // Distribute rounding differences
    parts.sort((a, b) => {

        if (a.remainder === b.remainder) return 0;

        return a.remainder > b.remainder ? -1 : 1;
    });

    const remaining = 10000 - allocated;

    for (let i = 0; i < remaining; i++) {
        parts[i].points++;
    }
}


// ================= PROCESS INVESTMENT =================

async function processInvestment(connection, round, commitment) {

    const valuation = BigInt(round.valuation);
    const amount = BigInt(commitment.amount);
    const target = BigInt(round.target_amount);

    if (valuation <= 0n || amount <= 0n) {
        equityError("Invalid valuation or investment amount");
    }


    // Find the latest ownership snapshot before this round
    const [previous] = await connection.execute(
        `SELECT MAX(round_id) AS round_id
         FROM EQUITY_HISTORY
         WHERE startup_id = ?
         AND round_id < ?`,
        [round.startup_id, round.round_id]
    );

    if (!previous[0].round_id) {
        equityError("Previous equity history not found");
    }


    // Retrieve ownership before the current funding round
    const [baseOwners] = await connection.execute(
        `SELECT founder_id, investor_id, equity_percentage
         FROM EQUITY_HISTORY
         WHERE startup_id = ?
         AND round_id = ?
         ORDER BY ownership_id`,
        [round.startup_id, previous[0].round_id]
    );

    const baseTotal = baseOwners.reduce(
        (sum, owner) =>
            sum + Math.round(Number(owner.equity_percentage) * 100),
        0
    );

    if (baseTotal !== 10000) {
        equityError("Previous ownership must equal 100%");
    }


    // Retrieve existing investments in this round
    const [investments] = await connection.execute(
        `SELECT investment_id, investor_id,
                CAST(amount_invested AS CHAR) AS amount
         FROM INVESTMENT
         WHERE round_id = ?
         ORDER BY investment_id`,
        [round.round_id]
    );

    // Add the new investment to the calculation
    investments.push({
        investment_id: null,
        investor_id: commitment.investor_id,
        amount: commitment.amount
    });


    // Calculate total investment and post-money valuation
    const totalRaised = investments.reduce(
        (sum, investment) => sum + BigInt(investment.amount),
        0n
    );

    if (target > 0n && totalRaised > target) {
        equityError("Investment exceeds funding round target");
    }

    const postMoney = valuation + totalRaised;


    // Calculate ownership of previous shareholders
    const parts = baseOwners.map(owner => ({
        founder_id: owner.founder_id,
        investor_id: owner.investor_id,
        investment: false,
        numerator:
            BigInt(Math.round(Number(owner.equity_percentage) * 100))
            * valuation
    }));


    // Calculate newly acquired equity
    for (const investment of investments) {

        parts.push({
            founder_id: null,
            investor_id: investment.investor_id,
            investment: true,
            investment_id: investment.investment_id,
            amount: investment.amount,
            numerator: BigInt(investment.amount) * 10000n
        });
    }

    allocateEquity(parts, postMoney);


    // Combine ownership when an existing investor invests again
    const capTable = new Map();

    for (const part of parts) {

        if (part.investment && part.points === 0) {
            equityError("Investment equity is below database precision");
        }

        const key = stakeholderKey(part);

        if (capTable.has(key)) {

            capTable.get(key).points += part.points;

        } else {

            capTable.set(key, {
                founder_id: part.founder_id,
                investor_id: part.investor_id,
                points: part.points
            });
        }
    }

    for (const owner of capTable.values()) {

        if (owner.points <= 0) {
            equityError("Ownership is below database precision");
        }
    }


    // Insert new investment and update current-round allocations
    let newInvestmentId;

    for (const part of parts) {

        if (!part.investment) continue;

        const equity = (part.points / 100).toFixed(2);

        if (part.investment_id === null) {

            const [result] = await connection.execute(
                `INSERT INTO INVESTMENT
                 (investor_id, round_id,
                  amount_invested, equity_acquired)
                 VALUES (?, ?, ?, ?)`,
                [
                    part.investor_id,
                    round.round_id,
                    part.amount,
                    equity
                ]
            );

            newInvestmentId = result.insertId;

        } else {

            await connection.execute(
                `UPDATE INVESTMENT
                 SET equity_acquired = ?
                 WHERE investment_id = ?`,
                [equity, part.investment_id]
            );
        }
    }


    // Retrieve current-round ownership records
    const [currentOwners] = await connection.execute(
        `SELECT ownership_id, founder_id, investor_id
         FROM EQUITY_HISTORY
         WHERE startup_id = ?
         AND round_id = ?`,
        [round.startup_id, round.round_id]
    );

    const existing = new Map();

    for (const owner of currentOwners) {

        const key = stakeholderKey(owner);

        if (existing.has(key) || !capTable.has(key)) {
            equityError("Invalid current ownership records");
        }

        existing.set(key, owner.ownership_id);
    }


    // Save current-round ownership
    for (const [key, owner] of capTable) {

        const equity = (owner.points / 100).toFixed(2);

        if (existing.has(key)) {

            await connection.execute(
                `UPDATE EQUITY_HISTORY
                 SET equity_percentage = ?,
                     recorded_at = NOW()
                 WHERE ownership_id = ?`,
                [equity, existing.get(key)]
            );

        } else {

            await connection.execute(
                `INSERT INTO EQUITY_HISTORY
                 (startup_id, round_id, founder_id,
                  investor_id, equity_percentage)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                    round.startup_id,
                    round.round_id,
                    owner.founder_id,
                    owner.investor_id,
                    equity
                ]
            );
        }
    }


    // Update funding round totals
    await connection.execute(
        `UPDATE FUNDING_ROUND
         SET amount_raised = ?,
             total_amount_raised = ?
         WHERE round_id = ?`,
        [
            totalRaised.toString(),
            totalRaised.toString(),
            round.round_id
        ]
    );

    return {
        investment_id: newInvestmentId,
        amount_raised: totalRaised.toString()
    };
}

module.exports = { processInvestment };