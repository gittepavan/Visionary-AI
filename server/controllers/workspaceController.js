import sql from "../configs/db.js";
import { v2 as cloudinary } from "cloudinary";
import fs from "fs";
import pdf from "pdf-parse/lib/pdf-parse.js";

// ========================
// PROJECTS CONTROLLER
// ========================

export const getProjects = async (req, res) => {
    try {
        const { userId } = req.auth();
        const projects = await sql`
            SELECT p.*, 
                   COUNT(DISTINCT f.id)::int as files_count,
                   COUNT(DISTINCT c.id)::int as creations_count
            FROM projects p
            LEFT JOIN files f ON f.project_id = p.id
            LEFT JOIN creations c ON c.project_id = p.id
            WHERE p.user_id = ${userId}
            GROUP BY p.id
            ORDER BY p.updated_at DESC
        `;
        res.json({ success: true, projects });
    } catch (error) {
        console.error("getProjects error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const createProject = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { name, description, category = 'Personal' } = req.body;

        if (!name || !name.trim()) {
            return res.json({ success: false, message: "Project name is required" });
        }

        const [project] = await sql`
            INSERT INTO projects (user_id, name, description, category)
            VALUES (${userId}, ${name.trim()}, ${description || ''}, ${category})
            RETURNING *;
        `;

        await sql`
            INSERT INTO usage_events (user_id, module, operation, metadata)
            VALUES (${userId}, 'workspace', 'create_project', ${JSON.stringify({ projectId: project.id, name })})
        `;

        res.json({ success: true, project, message: "Project created successfully" });
    } catch (error) {
        console.error("createProject error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const updateProject = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { id } = req.params;
        const { name, description, category, status } = req.body;

        const [existing] = await sql`SELECT id FROM projects WHERE id = ${id} AND user_id = ${userId}`;
        if (!existing) {
            return res.json({ success: false, message: "Project not found or unauthorized" });
        }

        const [updated] = await sql`
            UPDATE projects
            SET name = COALESCE(${name}, name),
                description = COALESCE(${description}, description),
                category = COALESCE(${category}, category),
                status = COALESCE(${status}, status),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ${id} AND user_id = ${userId}
            RETURNING *;
        `;

        res.json({ success: true, project: updated, message: "Project updated successfully" });
    } catch (error) {
        console.error("updateProject error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const deleteProject = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { id } = req.params;

        const [deleted] = await sql`
            DELETE FROM projects
            WHERE id = ${id} AND user_id = ${userId}
            RETURNING id;
        `;

        if (!deleted) {
            return res.json({ success: false, message: "Project not found or unauthorized" });
        }

        res.json({ success: true, message: "Project deleted successfully" });
    } catch (error) {
        console.error("deleteProject error:", error);
        res.json({ success: false, message: error.message });
    }
};

// ========================
// FILES / KNOWLEDGE LIBRARY
// ========================

export const getFiles = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { projectId } = req.query;

        let filesQuery;
        if (projectId) {
            filesQuery = sql`SELECT * FROM files WHERE user_id = ${userId} AND project_id = ${projectId} ORDER BY created_at DESC`;
        } else {
            filesQuery = sql`SELECT * FROM files WHERE user_id = ${userId} ORDER BY created_at DESC`;
        }

        const files = await filesQuery;
        res.json({ success: true, files });
    } catch (error) {
        console.error("getFiles error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const uploadKnowledgeFile = async (req, res) => {
    const file = req.file;
    try {
        const { userId } = req.auth();
        const { projectId, name } = req.body;

        if (!file) {
            return res.json({ success: false, message: "Please select a file to upload" });
        }

        if (file.size > 15 * 1024 * 1024) {
            return res.json({ success: false, message: "File exceeds 15MB maximum limit" });
        }

        const fileName = (name && name.trim()) || file.originalname;
        const ext = file.originalname.split('.').pop().toLowerCase();
        let extractedText = "";

        // Extract text based on file type
        if (ext === 'pdf') {
            const dataBuffer = fs.readFileSync(file.path);
            const pdfData = await pdf(dataBuffer);
            extractedText = pdfData.text ? pdfData.text.trim() : "";
        } else if (ext === 'txt' || ext === 'md' || ext === 'json' || ext === 'csv') {
            extractedText = fs.readFileSync(file.path, 'utf8').trim();
        } else if (ext === 'docx') {
            // Basic text extraction for DOCX
            try {
                const content = fs.readFileSync(file.path, 'utf8');
                extractedText = content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            } catch (docxErr) {
                console.warn("Docx text extract fallback:", docxErr.message);
            }
        }

        // Upload file to Cloudinary
        let fileUrl = "";
        try {
            const uploadRes = await cloudinary.uploader.upload(file.path, {
                folder: 'visionary_knowledge_library',
                resource_type: 'auto'
            });
            fileUrl = uploadRes.secure_url;
        } catch (uploadErr) {
            console.error("Cloudinary file upload error:", uploadErr.message);
            fileUrl = `/uploads/${file.filename}`;
        }

        const [newFile] = await sql`
            INSERT INTO files (user_id, project_id, name, file_url, file_type, size_bytes, extracted_text)
            VALUES (${userId}, ${projectId ? parseInt(projectId) : null}, ${fileName}, ${fileUrl}, ${ext}, ${file.size}, ${extractedText})
            RETURNING *;
        `;

        await sql`
            INSERT INTO usage_events (user_id, module, operation, metadata)
            VALUES (${userId}, 'workspace', 'upload_file', ${JSON.stringify({ fileId: newFile.id, name: fileName, size: file.size })})
        `;

        res.json({ success: true, file: newFile, message: "File processed and added to knowledge library!" });
    } catch (error) {
        console.error("uploadKnowledgeFile error:", error);
        res.json({ success: false, message: error.message });
    } finally {
        if (file && file.path && fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
        }
    }
};

export const deleteFile = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { id } = req.params;

        const [deleted] = await sql`
            DELETE FROM files
            WHERE id = ${id} AND user_id = ${userId}
            RETURNING id;
        `;

        if (!deleted) {
            return res.json({ success: false, message: "File not found or unauthorized" });
        }

        res.json({ success: true, message: "File removed from knowledge library" });
    } catch (error) {
        console.error("deleteFile error:", error);
        res.json({ success: false, message: error.message });
    }
};

// ========================
// CREATIONS EXTENSIONS
// ========================

export const toggleFavoriteCreation = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { id } = req.body;

        const [creation] = await sql`
            SELECT id, is_favorite FROM creations WHERE id = ${id} AND user_id = ${userId}
        `;

        if (!creation) {
            return res.json({ success: false, message: "Creation not found" });
        }

        const newFav = !creation.is_favorite;
        await sql`UPDATE creations SET is_favorite = ${newFav} WHERE id = ${id} AND user_id = ${userId}`;

        res.json({ success: true, is_favorite: newFav, message: newFav ? "Added to favorites" : "Removed from favorites" });
    } catch (error) {
        console.error("toggleFavoriteCreation error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const updateCreation = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { id } = req.params;
        const { projectId, title } = req.body;

        const [updated] = await sql`
            UPDATE creations
            SET project_id = COALESCE(${projectId ? parseInt(projectId) : null}, project_id),
                title = COALESCE(${title}, title),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ${id} AND user_id = ${userId}
            RETURNING *;
        `;

        if (!updated) {
            return res.json({ success: false, message: "Creation not found or unauthorized" });
        }

        res.json({ success: true, creation: updated, message: "Creation updated successfully" });
    } catch (error) {
        console.error("updateCreation error:", error);
        res.json({ success: false, message: error.message });
    }
};
