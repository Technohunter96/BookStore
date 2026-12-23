import path from "path"
import express from "express"
import multer from "multer"
import { protect, admin } from "../middleware/authMiddleware.js"
import asyncHandler from "../middleware/asyncHandler.js"
import { uploadToR2 } from "../utils/r2.js"

const router = express.Router()

const MAX_SIZE = 5 * 1024 * 1024 // 5 MB
const ALLOWED = { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"] }

// The file stays in memory and goes straight to Cloudflare R2 (nothing is written to the local disk)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE, files: 1 },
  fileFilter(req, file, cb) {
    const extension = path.extname(file.originalname).toLowerCase()
    if (ALLOWED[file.mimetype]?.includes(extension)) return cb(null, true)
    cb(new Error("Images only! (JPG or PNG)"))
  },
})

// Turn multer errors (wrong type, too large) into a 400 response instead of a 500
const uploadImage = (req, res, next) =>
  upload.single("image")(req, res, (error) => {
    if (error) {
      res.status(400)
      return next(error.code === "LIMIT_FILE_SIZE" ? new Error("Image is larger than 5 MB") : error)
    }
    next()
  })

// Only a signed-in admin may upload (the book edit screen is admin only)
router.post(
  "/",
  protect,
  admin,
  uploadImage,
  asyncHandler(async (req, res) => {
    if (!req.file) {
      res.status(400)
      throw new Error("No image uploaded")
    }

    const extension = path.extname(req.file.originalname).toLowerCase()
    const image = await uploadToR2(req.file.buffer, req.file.mimetype, extension)

    res.send({ message: "Image uploaded successfully", image })
  })
)

export default router
