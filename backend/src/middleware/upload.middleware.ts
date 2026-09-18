import multer from "multer";
import { Request, Response, NextFunction } from "express";
import { matchesFileSignature } from "../utils/uploadValidation";

const storage = multer.memoryStorage();

const certificateFileFilter = (
    _req: Request,
    file: Express.Multer.File,
    cb: multer.FileFilterCallback
) => {
    const allowedMimeTypes = ["image/jpeg", "image/png", "application/pdf"];
    
    if (allowedMimeTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error("Unsupported file type. Only JPEG, PNG, and PDF files are allowed."));
    }
};

const galleryFileFilter = (
    _req: Request,
    file: Express.Multer.File,
    cb: multer.FileFilterCallback
) => {
    const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
    
    if (allowedMimeTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error("Unsupported file type. Only JPEG, PNG, and WebP images are allowed."));
    }
};

const certificateUpload = multer({
    storage,
    fileFilter: certificateFileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB
    },
});

const galleryUpload = multer({
    storage,
    fileFilter: galleryFileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB
    },
});

export const uploadCertificate = (req: Request, res: Response, next: NextFunction) => {
    certificateUpload.single("certificate")(req, res, (err: any) => {
        if (err instanceof multer.MulterError) {
            if (err.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({
                    success: false,
                    message: "Certificate file exceeds 5MB size limit",
                });
            }
            return res.status(400).json({
                success: false,
                message: `File upload error: ${err.message}`,
            });
        } else if (err) {
            return res.status(400).json({
                success: false,
                message: err.message || "Invalid file upload",
            });
        }
        if (req.file && !matchesFileSignature(req.file.buffer, req.file.mimetype)) {
            return res.status(400).json({success:false,message:"Certificate content does not match its declared file type"});
        }
        next();
    });
};

export const uploadGalleryImage = (req: Request, res: Response, next: NextFunction) => {
    galleryUpload.single("image")(req, res, (err: any) => {
        if (err instanceof multer.MulterError) {
            if (err.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({
                    success: false,
                    message: "Gallery image exceeds 5MB size limit",
                });
            }
            return res.status(400).json({
                success: false,
                message: `Image upload error: ${err.message}`,
            });
        } else if (err) {
            return res.status(400).json({
                success: false,
                message: err.message || "Invalid image upload",
            });
        }
        if (req.file && !matchesFileSignature(req.file.buffer, req.file.mimetype)) {
            return res.status(400).json({success:false,message:"Image content does not match its declared file type"});
        }
        next();
    });
};
