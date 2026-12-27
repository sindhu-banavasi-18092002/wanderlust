// Existing listings have no category field. Match the words hosts already use.
const categories = [
    ["Trending", "fa-solid fa-fire", null],
    ["Rooms", "fa-solid fa-bed", /\b(rooms?|suites?|apartments?|studios?|lofts?)\b/i],
    ["Iconic Cities", "fa-solid fa-mountain-city", /\b(cit(?:y|ies)|urban|downtown|metropolis|skyline)\b/i],
    ["Castles", "fa-brands fa-fort-awesome", /\b(castles?|forts?|palaces?|ch[aâ]teaux?)\b/i],
    ["Amazing Pools", "fa-solid fa-person-swimming", /\bpools?\b/i],
    ["Camping", "fa-solid fa-campground", /\b(camp(?:s|ing|sites?)?|glamping|tents?)\b/i],
    ["Farms", "fa-solid fa-cow", /\b(farms?|farmhouses?|farmstays?|ranches|ranch)\b/i],
    ["Arctic", "fa-solid fa-snowflake", /\b(arctic|snow\w*|igloos?|glaciers?|lapland)\b/i],
    ["Domes", "fa-solid fa-igloo", /\b(domes?|igloos?|geodesic)\b/i],
    ["Boats", "fa-solid fa-ship", /\b(houseboats?|boats?|yachts?|sailboats?)\b/i],
];

function listingFilter(query) {
    const q = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
    const [category, , pattern] = categories.find(([name]) => name === query.category) || [];
    const clauses = [];
    if (q) {
        const text = new RegExp(RegExp.escape(q), "i");
        clauses.push({$or: ["title","location","country","description"].map(key => ({[key]:text}))});
    }
    if (pattern) clauses.push({$or:[{title:pattern}, {description:pattern}]});
    // Trending shows stays with reviews, without changing the default sort.
    if (category === "Trending") clauses.push({"reviews.0":{$exists:true}});
    return {filter:clauses.length ? {$and:clauses} : {}, q, category};
}

module.exports = {categories, listingFilter};
