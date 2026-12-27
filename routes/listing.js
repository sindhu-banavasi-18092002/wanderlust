const express=require("express");
const router = express.Router();
const wrapAsync=require("../utils/wrapAsync.js");
const Listing=require("../models/listing.js");
const {isLoggedIn,isOwner,validateListing}=require("../middleware.js");
const listingController=require("../controllers/listings.js");
const multer  = require("multer")
const {storage}=require("../cloudConfig.js");
const ExpressError = require("../utils/ExpressError");
const upload = multer({
    storage,
    limits: {fileSize: 5 * 1024 * 1024, files: 1},
    fileFilter(req, file, done) {
        if (!["image/jpeg", "image/png"].includes(file.mimetype)) {
            return done(new ExpressError(400, "Please upload a JPEG or PNG image."));
        }
        done(null, true);
    }
});

router
.route("/")
.get(wrapAsync(listingController.index))
.post(
    isLoggedIn,
    upload.single("listing[image][url]"),
    validateListing,
    wrapAsync(listingController.createListing)
);

//new Route
router.get("/new",isLoggedIn,listingController.renderNewForm);

router
.route("/:id")
.get(wrapAsync(listingController.showListing))
.put(
    isLoggedIn,
    wrapAsync(isOwner),
    upload.single("listing[image][url]"),
    validateListing,
    wrapAsync(listingController.updateListing)
)
.delete(
    isLoggedIn,
    wrapAsync(isOwner),
    wrapAsync(listingController.destroyListing)
);    

//Edit route
router.get("/:id/edit",
    isLoggedIn,
    wrapAsync(isOwner),
    wrapAsync(listingController.renderEditForm)
);

module.exports=router;
