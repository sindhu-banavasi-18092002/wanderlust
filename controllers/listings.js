const Listing=require("../models/listing");
const {isObjectIdOrHexString}=require("mongoose");
const ExpressError=require("../utils/ExpressError.js");

module.exports.index=async (req, res) => {
 const query=typeof req.query.q==="string" ? req.query.q.trim().slice(0,100) : "";
 const match=query ? new RegExp(RegExp.escape(query),"i") : null;
 const allListings=await Listing.find(match ? { $or: [{ title:match },{ location:match },{ country:match }] } : {});
 res.render("listings/index.ejs",{allListings});
};


module.exports.renderNewForm=(req,res)=>{
    res.render("listings/new.ejs");
};

module.exports.showListing=async(req,res) => {
    let {id}=req.params;
    if (!isObjectIdOrHexString(id)) throw new ExpressError(404,"Listing not found");
    const listing=await Listing.findById(id)
    .populate({
        path:"reviews",
        populate:{
            path:"author",
        },
    })
    .populate("owner");
    if(!listing){
        req.flash("error","Listing you requested for does not exist");
        return res.redirect("/listings");
    }
    res.render("listings/show.ejs",{listing});
};

module.exports.createListing=async(req,res,next) => {
    if (!req.file) throw new ExpressError(400,"Please upload a listing image.");
    let url=req.file.path;
    let filename=req.file.filename;

    const newListing=new Listing(req.body.listing);
    newListing.owner=req.user._id;
    newListing.image={url,filename};
    await newListing.save();
    req.flash("success","New Listing Created!");
    res.redirect("/listings");
};

module.exports.renderEditForm=async(req,res) =>{
    let {id}=req.params;
    const listing=await Listing.findById(id);
if(!listing){
    req.flash("error","Listing you requested for does  not exist!");
    return res.redirect("/listings");
}
 let originalImageUrl=listing.image?.url || "";
 originalImageUrl=originalImageUrl.replace("/upload/","/upload/w_250/")
res.render("listings/edit.ejs",{listing,originalImageUrl});
};

module.exports.updateListing=async(req,res) => {
    let {id}=req.params;  
   const changes={...req.body.listing};
   if (req.file) changes.image={url:req.file.path,filename:req.file.filename};
   const listing=await Listing.findOneAndUpdate({_id:id,owner:req.user._id},changes,{runValidators:true});
   if (!listing) throw new ExpressError(404,"Listing not found");
    req.flash("success","Listing Updated!")
    res.redirect(`/listings/${id}`);

};

module.exports.destroyListing=async(req,res) => {  
    let {id}=req.params;
    const listing=await Listing.findOneAndDelete({_id:id,owner:req.user._id});
    if (!listing) throw new ExpressError(404,"Listing not found");
    req.flash("success","Listing Deleted!");
    res.redirect("/listings");
};