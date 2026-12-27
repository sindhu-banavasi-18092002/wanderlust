// In-process requests exercise the real Express, Passport and EJS stack. No Atlas writes.
const test = require('node:test');
const assert = require('node:assert/strict');
const {IncomingMessage, ServerResponse} = require('node:http');
const {Duplex} = require('node:stream');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const {Types} = require('mongoose');
const Listing = require('../models/listing');
const User = require('../models/user');
const Review = require('../models/review');
const {listingFilter} = require('../utils/discovery');
const {reviewSchema, listingSchema} = require('../schema');

process.env.NODE_ENV = 'test';
process.env.ATLASDB_URL = 'mongodb://127.0.0.1/wanderlust_test';
process.env.SECRET = 'local-test-only';
const store = test.mock.method(MongoStore, 'create', () => new session.MemoryStore());
const app = require('../app');
store.mock.restore();

function client() {
    let cookie='';
    return function request(url, fields) {
        return new Promise((resolve, reject) => {
            const socket = new Duplex({read(){}, write(chunk, encoding, cb){cb();}});
            const req = new IncomingMessage(socket);
            req.url = url;
            req.method = fields ? 'POST' : 'GET';
            const data = fields ? new URLSearchParams(fields).toString() : '';
            req.headers = {host:'localhost', cookie, 'content-type':'application/x-www-form-urlencoded',
                           'content-length':String(Buffer.byteLength(data))};
            const res = new ServerResponse(req);
            res.socket=socket;
            const chunks = [];
            res.write = function(chunk) {
                if (!this.headersSent) this.writeHead(this.statusCode);
                if (chunk) chunks.push(Buffer.from(chunk));
                return true;
            };
            res.end = function(chunk) {
                this.write(chunk);
                this.emit('finish');
                return this;
            };
            res.on('finish', () => {
                const sent = res.getHeader('set-cookie');
                if (sent) cookie = sent[0].split(';')[0];
                resolve({status:res.statusCode, headers:res.getHeaders(), location:res.getHeader('location'),
                         html:Buffer.concat(chunks).toString()});
                socket.destroy();
            });
            res.on('error',reject);
            app(req,res);
            if (data) req.push(Buffer.from(data));
            req.push(null);
        });
    };
}

const stay = {_id:new Types.ObjectId(), title:'Cozy Beachfront Cottage', price:2000,
    country:'India', location:'Goa', description:'A room with a pool', reviews:[]};

test('destination is literal, bounded, case insensitive and combined with one known category', () => {
    const query = listingFilter({q:'  gOa  ',category:'Rooms'});
    assert.equal(query.q, 'gOa');
    const [search, category] = query.filter.$and;
    assert.ok(search.$or.some(clause=>clause.location?.test(stay.location)));
    assert.ok(category.$or.some(clause=>clause.description?.test(stay.description)));
    const literal = listingFilter({q:'a+b.co'}).filter.$and[0].$or[0].title;
    assert.ok(literal.test('A+B.co'));
    assert.ok(!literal.test('abXco'));
    assert.deepEqual(listingFilter({q:['Goa'],category:'other'}).filter,{});
    assert.equal(listingFilter({q:'x'.repeat(100)}).q.length,80);
});

test('nightly values, whitespace, and review ratings are checked on the server', () => {
    const listing = {title:'Stay',description:'Nice',country:'India',location:'Goa',price:'0'};
    assert.equal(listingSchema.validate({listing}).value.listing.price,0);
    assert.ok(listingSchema.validate({listing:{...listing,price:-2}}).error);
    for (const rating of ['',undefined,0,1.5,6]) {
        assert.ok(reviewSchema.validate({review:{comment:'Test',rating}}).error);
    }
    assert.ok(reviewSchema.validate({review:{rating:3,comment:'  '}}).error);
    assert.equal(reviewSchema.validate({review:{rating:'5',comment:' Good '}}).value.review.comment,'Good');
});

test('home, footer links, login, signup, missing pages and guest redirects', async () => {
    const request=client();
    assert.equal((await request('/')).location,'/listings');
    for (const path of ['/terms','/privacy','/login','/signup']) {
        const result=await request(path);
        assert.equal(result.status,200,path);
        assert.match(result.html,/name="q"/);
    }
    assert.equal((await request('/missing')).status,404);
    assert.equal((await request('/listings/new')).location,'/login');
    assert.match((await request('/login')).html,/Please log in to continue/);
    assert.equal((await request('/listings/'+stay._id+'/reviews',{})).location,'/login');
});

test('list renders real links, both prices, and an escaped empty search', async t => {
    t.mock.method(Listing,'find',filter=>({
        select(){return this;},
        lean:async()=> Object.keys(filter).length ? [] : [stay]
    }));
    const request=client();
    const page=await request('/listings');
    assert.equal(page.status,200);
    assert.match(page.html,/Cozy Beachfront Cottage/);
    assert.match(page.html,/2,000\/night/);
    assert.match(page.html,/2,360\/night/);
    assert.match(page.html,/category=Rooms/);
    const empty=await request('/listings?q=%3Ctest%3E');
    assert.equal(empty.status,200);
    assert.match(empty.html,/No matching stays/);
    assert.match(empty.html,/&lt;test&gt;/);
    assert.doesNotMatch(empty.html,/<test>/);
});

test('signup, logout, login and protected return path with in-memory accounts', async t => {
    const accounts = new Map();
    t.mock.method(User,'findByUsername',async name=>accounts.get(name));
    t.mock.method(User.prototype,'save',async function(){accounts.set(this.username,this); return this;});
    const request=client();
    const credentials={username:'demo',password:'only-for-this-test'};
    assert.equal((await request('/signup',{...credentials,email:'broken'})).location,'/signup');
    assert.equal(accounts.size,0);
    assert.equal((await request('/signup',{...credentials,email:'test@example.org'})).location,'/listings');
    assert.match((await request('/listings/new')).html,/listing\[image\]\[url\]/);
    assert.equal((await request('/logout')).location,'/listings');
    assert.equal((await request('/listings/new')).location,'/login');
    assert.equal((await request('/login',{...credentials,password:'wrong'})).location,'/login');
    assert.equal((await request('/login',credentials)).location,'/listings/new');
    assert.match((await request('/listings/new')).html,/Log out/);
});

test('only authors get a review delete control; missing authors and images are safe', async () => {
    const author = {_id:new Types.ObjectId(), username:'author'};
    const other = {_id:new Types.ObjectId(), username:'guest'};
    const review = {_id:new Types.ObjectId(),author,comment:'Nice',rating:5};
    const listing = {...stay,owner:null,reviews:[review,{...review,author:null}]};
    const render=(currUser)=>new Promise((resolve,reject)=>app.render('listings/show.ejs',
        {currUser,listing,success:[],error:[]},(err,html)=>err?reject(err):resolve(html)));
    for(const user of [null,other]) assert.doesNotMatch(await render(user),/method=DELETE/);
    const html=await render(author);
    assert.equal(html.match(/method=DELETE/g).length,1);
    assert.match(html,/first-rate1" required/);
});

test('server checks both author and listing before review removal', async t => {
    const {isReviewAuthor} = require('../middleware');
    const author=new Types.ObjectId();
    let belongs=false;
    t.mock.method(Listing,'exists',async()=>belongs);
    t.mock.method(Review,'findById',()=>({select:async()=>({author})}));
    const check=async id=>{
        let allowed=false;
        await isReviewAuthor({params:{id:stay._id,reviewId:new Types.ObjectId()}, user:{_id:id},flash(){}},
            {redirect(){}},()=>{allowed=true;});
        return allowed;
    };
    assert.equal(await check(author),false);
    belongs=true;
    assert.equal(await check(new Types.ObjectId()),false);
    assert.equal(await check(author),true);
});

test('an edit keeps the original image unless a replacement is uploaded', async t => {
    const {updateListing} = require('../controllers/listings');
    const owner = new Types.ObjectId();
    const listing = {...stay, owner, image:{url:'https://example.org/pic.png', filename:'before'}};
    const fields = {title:'Edited title',price:1600,description:'Sunny',country:'India',location:'Goa'};
    const html=await new Promise((resolve,reject)=>app.render('listings/edit.ejs',
        {currUser:{_id:owner},listing,originalImageUrl:listing.image.url,success:[],error:[]},
        (err,body)=>err?reject(err):resolve(body)));
    assert.match(html,/\?_method=PUT/);
    assert.match(html,/pic.png/);
    assert.equal((html.match(/<form\b/g)||[]).length,(html.match(/<\/form>/g)||[]).length);
    const writes=[];
    t.mock.method(Listing,'findOneAndUpdate',async(filter,update,options)=>{
        assert.deepEqual(filter,{_id:stay._id,owner});
        assert.equal(options.runValidators,true);
        writes.push(update.$set);
        return listing;
    });
    const req={params:{id:stay._id},body:{listing:fields},user:{_id:owner},flash(){}};
    const res={redirect:url=>assert.equal(url,'/listings/'+stay._id)};
    await updateListing(req,res);
    assert.deepEqual(writes[0],fields);
    req.file={path:'https://example.org/updated.jpg',filename:'replacement'};
    await updateListing(req,res);
    assert.deepEqual(writes[1],{...fields,image:{url:req.file.path,filename:req.file.filename}});
});

test('a missing or malformed listing is handled without a server error', async t => {
    const request=client();
    t.mock.method(Listing,'findById',id=>({
        populate(){return this;},
        then(resolve,reject){
            if (id === 'invalid') return reject(Object.assign(new Error('bad id'),{name:'CastError'}));
            resolve(null);
        }
    }));
    assert.equal((await request('/listings/invalid')).status,404);
    assert.equal((await request('/listings/'+stay._id)).location,'/listings');
});

test('demo identity, guest navigation and same-site forms on the public entry pages', async t => {
    t.mock.method(Listing,'find',()=>({select(){return this;},lean:async()=>[stay]}));
    const request=client();
    const landing=await request('/');
    assert.equal(landing.location,'/listings');
    for (const path of [landing.location, '/login', '/signup']) {
        const {status, html, headers}=await request(path);
        assert.equal(status,200,path);
        assert.match(html,/Wanderlust travel demo/);
        assert.match(html,/Browse without an account/);
        assert.match(html,/No bookings or payments/);
        assert.match(headers['content-security-policy'],/form-action 'self'/);
        assert.match(headers['content-security-policy'],/frame-ancestors 'none'/);
        assert.equal(headers['x-content-type-options'],'nosniff');
        assert.doesNotMatch(html,/<form[^>]+action="(https?:|\/\/)/i);
        if (path==='/listings') {
            assert.doesNotMatch(html,/type="password"/);
            assert.match(html,/Cozy Beachfront Cottage/);
        } else {
            assert.ok(html.includes('action="'+path+'" method="post"'));
            assert.match(html,/Browse as a guest/);
            assert.match(html,path==='/signup' ? /traveller@example.com/ : /Never enter a password from another website/);
        }
    }
});
