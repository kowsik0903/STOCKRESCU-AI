
const express = require("express");
const router = express.Router();

const db = require("../config/turso");
const authMiddleware = require("../middleware/authMiddleware");

// Protect all chat APIs
router.use(authMiddleware);


// GET all chats belonging to the logged-in retailer
router.get("/", async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await db.execute({
            sql: `SELECT id, client_chat_id, title, created_at
                  FROM chat_sessions
                  WHERE user_id = ?
                  ORDER BY created_at DESC`,
            args: [userId]
        });

        const chats = result.rows;

        for (const chat of chats) {
            const messageResult = await db.execute({
                sql: `SELECT sender, content, created_at
                      FROM chat_messages
                      WHERE chat_id = ?
                      ORDER BY id ASC`,
                args: [chat.id]
            });

            chat.messages = messageResult.rows;
        }

        res.json({
            status: "success",
            chats
        });

    } catch (error) {
        console.error("Load chats error:", error);

        res.status(500).json({
            status: "error",
            message: "Unable to load chat history"
        });
    }
});


// SAVE OR UPDATE a complete chat conversation
router.put("/:clientChatId", async (req, res) => {
    let transaction;

    try {
        const userId = req.user.id;
        const clientChatId = req.params.clientChatId;

        const { title, messages } = req.body;

        if (!title || !Array.isArray(messages)) {
            return res.status(400).json({
                status: "error",
                message: "Title and messages are required"
            });
        }

        // Validate messages before starting transaction
        for (const message of messages) {
            if (
                !message ||
                !["user", "assistant"].includes(message.sender) ||
                typeof message.content !== "string"
            ) {
                return res.status(400).json({
                    status: "error",
                    message: "Invalid chat message"
                });
            }
        }

        transaction = await db.transaction("write");

        // Find existing chat belonging to this retailer
        const existingResult = await transaction.execute({
            sql: `SELECT id FROM chat_sessions
                  WHERE user_id = ? AND client_chat_id = ?`,
            args: [userId, clientChatId]
        });

        let chatId;

        if (existingResult.rows.length > 0) {
            chatId = existingResult.rows[0].id;

            await transaction.execute({
                sql: `UPDATE chat_sessions
SET title = ?, created_at = CURRENT_TIMESTAMP
WHERE id = ? AND user_id = ?`,
                args: [title, chatId, userId]
            });

            await transaction.execute({
                sql: "DELETE FROM chat_messages WHERE chat_id = ?",
                args: [chatId]
            });

        } else {
            const insertResult = await transaction.execute({
                sql: `INSERT INTO chat_sessions
                      (user_id, client_chat_id, title)
                      VALUES (?, ?, ?)`,
                args: [userId, clientChatId, title]
            });

            chatId = insertResult.lastInsertRowid;
        }

        // Insert current messages
        for (const message of messages) {
            await transaction.execute({
                sql: `INSERT INTO chat_messages
                      (chat_id, sender, content)
                      VALUES (?, ?, ?)`,
                args: [chatId, message.sender, message.content]
            });
        }

        await transaction.commit();

        res.json({
            status: "success",
            message: "Chat saved successfully"
        });

    } catch (error) {
        if (transaction) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error("Chat rollback error:", rollbackError);
            }
        }

        console.error("Save chat error:", error);

        res.status(500).json({
            status: "error",
            message: "Unable to save chat"
        });

    } finally {
        if (transaction) {
            transaction.close();
        }
    }
});


// DELETE a chat belonging to the logged-in retailer
router.delete("/:clientChatId", async (req, res) => {
    try {
        const userId = req.user.id;
        const clientChatId = req.params.clientChatId;

        const result = await db.execute({
            sql: `DELETE FROM chat_sessions
                  WHERE user_id = ? AND client_chat_id = ?`,
            args: [userId, clientChatId]
        });

        if (Number(result.rowsAffected) === 0) {
            return res.status(404).json({
                status: "error",
                message: "Chat not found"
            });
        }

        res.json({
            status: "success",
            message: "Chat deleted successfully"
        });

    } catch (error) {
        console.error("Delete chat error:", error);

        res.status(500).json({
            status: "error",
            message: "Unable to delete chat"
        });
    }
});


module.exports = router;
