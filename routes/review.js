const express=require("express");
const router = express.Router({mergeParams:true});//to access the params from the parent route helps in accessing the listing id in the review routes
const wrapAsync=require("../utils/wrapAsync.js");
const ExpressError=require("../utils/ExpressError.js");
const Review=require("../models/review.js");
const Listing=require("../models/listing.js");
const {validateReview,isLoggedIn,isReviewAuthor}=require("../middleware.js")
const reviewController=require("../controllers/reviews.js");

//post review route
router.post(
    "/",
    isLoggedIn,
    validateReview,
    wrapAsync(reviewController.createReview)
);

//delete reviews route 
router.delete(
    "/:reviewId",
    isLoggedIn,
    wrapAsync(isReviewAuthor),
    wrapAsync(reviewController.destroyReview));

module.exports=router;
