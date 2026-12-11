import multer from "multer";
import path from "path";
import os from "os";

const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, os.tmpdir());
    }
});

const createValidatedUploader = ({
    allowedExtensions,
    allowedMimeTypes,
    maxSizeBytes,
    label
}) => {
    return multer({
        storage,
        limits: {
            fileSize: maxSizeBytes,
            files: 1
        },
        fileFilter: (_req, file, cb) => {
            const ext = path.extname(file.originalname || "").toLowerCase();
            const mime = (file.mimetype || "").toLowerCase();

            const extOk = allowedExtensions.includes(ext);
            const mimeOk = allowedMimeTypes.includes(mime);

            if (!extOk || !mimeOk) {
                const err = new Error(
                    `Invalid ${label} file type (${ext || mime || "unknown"}). Allowed: ${allowedExtensions.join(", ")}`
                );
                err.code = "INVALID_FILE_TYPE";
                err.statusCode = 400;
                return cb(err);
            }

            cb(null, true);
        }
    });
};

export const uploadDocument = createValidatedUploader({
    allowedExtensions: [".pdf", ".docx", ".txt", ".md", ".csv", ".json"],
    allowedMimeTypes: [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "text/plain",
        "text/markdown",
        "text/x-markdown",
        "text/csv",
        "application/csv",
        "application/vnd.ms-excel",
        "application/json"
    ],
    maxSizeBytes: 15 * 1024 * 1024,
    label: "document"
});

export const uploadResume = createValidatedUploader({
    allowedExtensions: [".pdf", ".docx"],
    allowedMimeTypes: [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ],
    maxSizeBytes: 5 * 1024 * 1024,
    label: "resume"
});

export const uploadImage = createValidatedUploader({
    allowedExtensions: [".png", ".jpg", ".jpeg", ".webp"],
    allowedMimeTypes: ["image/png", "image/jpeg", "image/jpg", "image/webp"],
    maxSizeBytes: 5 * 1024 * 1024,
    label: "image"
});

// Default export alias preserving existing `upload` imports
export const upload = uploadDocument;
