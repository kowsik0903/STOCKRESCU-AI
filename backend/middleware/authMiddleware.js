
const jwt = require("jsonwebtoken");

const authMiddleware = (req, res, next) => {
    try {
        const token = req.cookies?.token;

        if (!token) {
            return res.status(401).json({
                status: "error",
                message: "Please log in to continue"
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        req.user = {
            id: decoded.id,
            name: decoded.name,
            email: decoded.email
        };

        next();

    } catch (error) {
        return res.status(401).json({
            status: "error",
            message: "Invalid or expired login session"
        });
    }
};

module.exports = authMiddleware;
