const Listing=require("../models/listing");

const {listingFilter, categories} = require("../utils/discovery");

module.exports.index=async (req, res) => {
 const {filter, q, category} = listingFilter(req.query);
 const allListings = await Listing.find(filter)
    .select("title image.url price").lean();
 res.render("listings/index.ejs",{allListings, q, category, categories});
};


module.exports.renderNewForm=(req,res)=>{
    res.render("listings/new.ejs");
};

module.exports.showListing=async(req,res) => {
    let {id}=req.params;
    const listing=await Listing.findById(id)
    .populate({
        path:"reviews",
        populate:{
            path:"author", select:"username",
        },
    })
    .populate("owner", "username");
    if(!listing){
        req.flash("error","Listing you requested for does not exist");
        return res.redirect("/listings");
    }
    res.render("listings/show.ejs",{listing});
};

module.exports.createListing=async(req,res,next) => {
    if(!req.file){
        req.flash("error","Please upload an image for the listing");
        return res.redirect("/listings/new");
    }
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
 let originalImageUrl=(listing.image && listing.image.url) || "";
 originalImageUrl=originalImageUrl.replace("/upload","/upload/w_250")
res.render("listings/edit.ejs",{listing,originalImageUrl});
};

module.exports.updateListing=async(req,res) => {
    const {id}=req.params;
    const changes = {...req.body.listing};
    if (req.file) changes.image = {url:req.file.path, filename:req.file.filename};
    const listing = await Listing.findOneAndUpdate(
        {_id:id, owner:req.user._id}, {$set:changes}, {runValidators:true, new:true}
    );
    if (!listing) {
        req.flash("error", "Listing no longer available.");
        return res.redirect("/listings");
    }
    req.flash("success","Listing Updated!")
    res.redirect(`/listings/${id}`);

};

module.exports.destroyListing=async(req,res) => {  
    let {id}=req.params;
    await Listing.findByIdAndDelete(id);
    req.flash("success","Listing Deleted!");
    res.redirect("/listings");
};