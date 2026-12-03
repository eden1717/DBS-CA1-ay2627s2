const commentModel = require("../models/commentModel");

// Handle database errors
const handleError = (err, res) => {
    console.error(err);

    if (err.code === "P0001") {
        return res.status(400).json({
            success: false,
            message: err.message
        });
    }

    if (err.code === "22P02" || err.code === "22003") {
        return res.status(400).json({
            success: false,
            message: "Invalid input value."
        });
    }

    return res.status(500).json({
        success: false,
        message: "Server error. Please try again."
    });
};

// Create a comment or reply
const createComment = async (req, res) => {
    try {
        const memberId = req.user.id;

        const {
            reviewId,
            commentText,
            parentCommentId = null
        } = req.body;

        const comment = await commentModel.createComment(
            memberId,
            reviewId,
            commentText,
            parentCommentId
        );

        res.status(201).json({
            success: true,
            message: "Comment posted successfully.",
            comment
        });

    } catch (err) {
        handleError(err, res);
    }
};

// Retrieve comments for a review
const getComments = async (req, res) => {
    try {
        const { reviewId } = req.params;

        const comments = await commentModel.getComments(
            reviewId
        );

        res.json({
            success: true,
            comments
        });

    } catch (err) {
        handleError(err, res);
    }
};

// Delete a comment
const deleteComment = async (req, res) => {
    try {
        const memberId = req.user.id;
        const { commentId } = req.body;

        const comment = await commentModel.deleteComment(
            memberId,
            commentId
        );

        res.json({
            success: true,
            message: "Comment deleted successfully.",
            comment
        });

    } catch (err) {
        handleError(err, res);
    }
};

module.exports = {
    createComment,
    getComments,
    deleteComment
};