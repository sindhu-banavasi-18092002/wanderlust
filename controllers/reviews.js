    const Listing=require("../models/listing");
    const Review=require("../models/review");
    
    module.exports.createReview=async(req,res) => {
    let listing=await Listing.findById(req.params.id);
    if(!listing){
        req.flash("error","Listing you requested for does not exist");
        return res.redirect("/listings");
    }
    let newReview=new Review(req.body.review);
    newReview.author=req.user._id;
    listing.reviews.push(newReview);

    await newReview.save();
    await listing.save();
    req.flash("success","New Review Created!");
    res.redirect(`/listings/${listing._id}`);
};

module.exports.destroyReview=async(req,res)=>{
    let {id,reviewId}=req.params;

    const updated = await Listing.updateOne(
        {_id:id, reviews:reviewId}, {$pull:{reviews:reviewId}}
    );
    if (!updated.modifiedCount) {
        req.flash("error", "Review not found on this listing.");
        return res.redirect("/listings");
    }
    await Review.findByIdAndDelete(reviewId);
    req.flash("success","Review Deleted!");
    res.redirect(`/listings/${id}`);
};