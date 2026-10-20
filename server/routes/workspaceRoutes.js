import express from "express";
import { auth } from "../middlewares/auth.js";
import { upload } from "../configs/multer.js";
import {
    getProjects,
    createProject,
    updateProject,
    deleteProject,
    getFiles,
    uploadKnowledgeFile,
    deleteFile,
    toggleFavoriteCreation,
    updateCreation
} from "../controllers/workspaceController.js";

const workspaceRouter = express.Router();

// Project routes
workspaceRouter.get('/projects', auth, getProjects);
workspaceRouter.post('/projects', auth, createProject);
workspaceRouter.put('/projects/:id', auth, updateProject);
workspaceRouter.delete('/projects/:id', auth, deleteProject);

// Knowledge library files routes
workspaceRouter.get('/files', auth, getFiles);
workspaceRouter.post('/upload-file', upload.single('file'), auth, uploadKnowledgeFile);
workspaceRouter.delete('/files/:id', auth, deleteFile);

// Creations extensions
workspaceRouter.post('/creations/toggle-favorite', auth, toggleFavoriteCreation);
workspaceRouter.put('/creations/:id', auth, updateCreation);

export default workspaceRouter;
