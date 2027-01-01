const path=require("path");
const dotenv=require("dotenv");

const isProduction=process.env.NODE_ENV==="production";
dotenv.config({
  path:path.join(__dirname,".env"),
  override:!isProduction
});

let mysql=require("mysql2");

const dbConfig={
 host:process.env.DB_HOST,
 user:process.env.DB_USERNAME,
 password:process.env.DB_PASSWORD,
 database:process.env.DB_NAME,
 port:Number(process.env.DB_PORT) || 3306
};

if(process.env.DB_SSL==="true"){
  dbConfig.ssl={
    rejectUnauthorized:true
  };
}

let conn=mysql.createPool({
  ...dbConfig,
  waitForConnections:true,
  connectionLimit:10,
  queueLimit:0,
  enableKeepAlive:true,
  keepAliveInitialDelay:10000
});

if(process.env.MOVIEGYAN_SKIP_DB_CONNECT!=="true"){
  conn.query("select 1",(err)=>{
    if(err){
      console.log("some problem :"+err);
    }else{
      console.log("database is connected....");
    }
  });
}

module.exports=conn;
module.exports.dbConfig=dbConfig;