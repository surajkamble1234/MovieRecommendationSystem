let express=require("express");
let bodyParser=require("body-parser");
let cookieParser=require("cookie-parser");
let router=require("../src/routes/route.js");
let conn=require("../db.js");
let session=require("express-session");
let jsonwebtoken=require("jsonwebtoken");
let nodemailer=require("nodemailer");
let path=require("path");
let app=express();

    const isProduction=process.env.NODE_ENV==="production";
    let sessionSecret=process.env.SESSION_SECRET;
    if(!sessionSecret){
        if(isProduction){
            throw new Error("SESSION_SECRET environment variable is required in production.");
        }
        sessionSecret=require("crypto").randomBytes(32).toString("hex");
        console.warn("SESSION_SECRET is not set; using a temporary development session secret.");
    }

    if(isProduction){
        app.set("trust proxy", 1);
    }

    app.use(express.static("public"));
 
    app.set("view engine", "ejs");  // �o. Correct setting
    app.set("views", path.join(__dirname, "..", "views"));  // �o. Ensure views folder exists

    

    app.use(bodyParser.json());
    app.use(express.urlencoded({extended:true}));
    app.use(session({
        secret:sessionSecret,
        resave:false,
        saveUninitialized:false,
        cookie:{
            httpOnly:true,
            sameSite:"lax",
            secure:isProduction,
            maxAge:1000*60*60*8
        }
    }));


    app.use("/",router);

    
module.exports=app;
