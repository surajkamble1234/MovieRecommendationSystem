let dotenv=require("dotenv");
    dotenv.config();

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

let conn=mysql.createConnection(dbConfig);

conn.connect((err)=>{
  if(err){
    console.log("some problem :"+err);
  }else{
    console.log("database is connected....");
  }
});

module.exports=conn;