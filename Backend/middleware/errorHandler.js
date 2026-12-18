function errorHandler(err, req, res, next) {

    // Log error on the backend for debugging
    console.error(err.message);

    // Handle invalid JSON requests
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON data"
        });
    }

    // Send a safe error response
    return res.status(500).json({
        success: false,
        message: "Internal server error"
    });
}

module.exports = errorHandler;