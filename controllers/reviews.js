    const Listing=require("../models/listing");
    const Review=require("../models/review");
    const ExpressError=require("../utils/ExpressError.js");
    const {isObjectIdOrHexString}=require("mongoose");
    
    module.exports.createReview=async(req,res) => {
    if (!isObjectIdOrHexString(req.params.id)) throw new ExpressError(404,"Listing not found");
    const listing=await Listing.findById(req.params.id);
    if (!listing) throw new ExpressError(404,"Listing not found");
    let newReview=new Review(req.body.review);
    newReview.author=req.user._id;
    await newReview.save();
    try {
        const result=await Listing.updateOne({_id:listing._id},{$push:{reviews:newReview._id}});
        if (!result.matchedCount) throw new ExpressError(404,"Listing not found");
    } catch (error) {
        await Review.deleteOne({_id:newReview._id});
        throw error;
    }
    req.flash("success","New Review Created!");
    res.redirect(`/listings/${listing._id}`);
};

module.exports.destroyReview=async(req,res)=>{
    let {id,reviewId}=req.params;

    await Listing.findByIdAndUpdate(id,{$pull:{reviews:reviewId}});
    await Review.findByIdAndDelete(reviewId);
    req.flash("success","Review Deleted!");
    res.redirect(`/listings/${id}`);
};