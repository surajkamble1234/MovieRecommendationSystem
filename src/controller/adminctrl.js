let adminmodel=require("../models/adminmodel.js");

let dotenv=require("dotenv").config();

const publicUserProfile=(user)=>({
  uid:user.uid,
  username:user.username,
  email:user.email,
  contact:user.contact,
  city:user.city,
  role:user.role
});

const countFromRows=(rows)=>{
  if(!Array.isArray(rows) || rows.length===0){
    return 0;
  }
  const row=rows[0];
  if(typeof row==="number"){
    return row;
  }
  if(row && typeof row==="object"){
    const key=Object.keys(row).find((name)=>name.toLowerCase().includes("count"));
    const value=Number(key ? row[key] : Object.values(row)[0]);
    return Number.isFinite(value) ? value : 0;
  }
  return 0;
};

const renderAdminDashboard=(res)=>{
  const tasks=[
    Promise.resolve().then(()=>adminmodel.viewalluser()),
    Promise.resolve().then(()=>adminmodel.allmovies()),
    Promise.resolve().then(()=>adminmodel.viewreview()),
    Promise.resolve().then(()=>adminmodel.viewrecommended())
  ];

  return Promise.allSettled(tasks).then(([usersResult,moviesResult,reviewsResult,recommendationsResult])=>{
    const resolveRows=(result,label)=>{
      if(result.status==="rejected"){
        console.error(label+" lookup failed:", result.reason);
        return null;
      }
      return Array.isArray(result.value) ? result.value : [];
    };

    const userRows=resolveRows(usersResult,"Admin dashboard users");
    const movieRows=resolveRows(moviesResult,"Admin dashboard movies");
    const reviewRows=resolveRows(reviewsResult,"Admin dashboard reviews");
    const recommendationRows=resolveRows(recommendationsResult,"Admin dashboard recommendations");

    const viewuserdata=userRows ? userRows.map(publicUserProfile) : [];
    const stats={
      users:userRows ? viewuserdata.length : null,
      movies:movieRows ? countFromRows(movieRows) : null,
      reviews:reviewRows ? reviewRows.length : null,
      recommendations:recommendationRows ? recommendationRows.length : null
    };
    const statErrors={
      users:userRows===null,
      movies:movieRows===null,
      reviews:reviewRows===null,
      recommendations:recommendationRows===null
    };
    const locals={
      viewuserdata,
      stats,
      statErrors,
      usersError:statErrors.users,
      hasDashboardError:Object.values(statErrors).some(Boolean)
    };

    if(locals.hasDashboardError){
      res.status(500).render("admindashboard.ejs",locals);
    }else{
      res.render("admindashboard.ejs",locals);
    }
  }).catch((err)=>{
    console.error("Admin dashboard render failed:", err);
    res.status(500).render("error.ejs");
  });
};

exports.adminctrl=((req,res)=>{
  res.render("home.ejs");
});
//user login
exports.userlogin=((req,res)=>{
    res.render("userlogin.ejs",{msg:""});
});
exports.usersignup=((req,res)=>{
   res.render("usersignup.ejs",{msg:""});
});

exports.userregister=((req,res)=>{
   
   let {username,password,confirmpassword,email,contact,city,role}=req.body;
   let result=adminmodel.addregisterdata(username,password,confirmpassword,email,contact,city,role);
   result.then((r)=>{
    res.render("userlogin.ejs",{msg:"Registration successful! You can now log in."});
   }).catch((err)=>{
    console.error("User registration failed:", err);
    res.render("usersignup.ejs",{msg:"data not store successfully..."});

   });
});

exports.validuserdata=((req,res)=>{
  let {username,password}=req.body;
  let promobj=adminmodel.validuserdata(username,password);
  promobj.then((ress)=>{
   if(ress.length>0){
      let role=ress[0].role;
      req.session.user_id=ress[0].uid;
      req.session.usernamee=ress[0].username;
      if(role==='user')
      {
       
       res.render("userdashboard.ejs", {viewprof: [publicUserProfile(ress[0])]});
      }else{
         res.render("userlogin.ejs",{msg:" invalid username and password "})
      }
      
   }else{
      res.render("userlogin.ejs",{msg:" invalid username and password "})
   }
  }).catch((err)=>{
      console.error("User login failed:", err);
      res.status(500).render("error.ejs");
  }); 
});

exports.userdashboard=((req,res)=>{
  let userid=req.session.user_id;
  if(!userid){
    return res.redirect("/user");
  }
  adminmodel.findUserProfileById(userid).then((users)=>{
    let profile=users && users.length>0 ? users[0] : null;
    if(!profile || profile.role!=='user'){
      return res.redirect("/user");
    }
    res.render("userdashboard.ejs",{viewprof:[publicUserProfile(profile)]});
  }).catch((err)=>{
    console.error("Dashboard profile lookup failed:", err);
    res.status(500).render("userdashboard.ejs",{viewprof:[],loadError:true});
  });
});



exports.updateuser=((req,res)=>{
  let userid=req.query.userid;
   let userupda=adminmodel.updateuser(userid);
   userupda.then((userupdatedata)=>{
   res.render("updateuser.ejs",{userupda:userupdatedata});

   }).catch((err)=>{
   console.error("Update user lookup failed:", err);
   res.status(500).render("updateuser.ejs",{userupda:[]});
  
   });
});

exports.finalupdateuser=((req,res)=>{
let {username,password,confirmpassword,contact,city,uid}=req.body;
let finalup=adminmodel.finalupdateuser(username,password,confirmpassword,contact,city,uid);
    finalup.then((userup)=>{
        res.render("userlogin.ejs",{msg:"data update successfully...."});
    }).catch((err)=>{
     res.render("userlogin.ejs",{msg:"data not update successfully...."});
    });
});

//admin login
exports.adminlogin=((req,res)=>{
   res.render("adminlogin.ejs",{msg:""});
});

exports.adminlogout=((req,res)=>{
  if(req.session){
    req.session.isadmin=false;
  }
  return res.redirect("/adminlogin");
});

exports.validadmin=((req,res)=>{
    let{username,password,adminkey}=req.body;
    let validadminn=adminmodel.validadmindata(username,password);
    validadminn.then((validad)=>{
      if(validad.length>0)
      {    let role=validad[0].role;
         if((adminkey===process.env.adminkey)&&role==='admin')
         {   req.session.isadmin=true;
            renderAdminDashboard(res);
         }else{
            res.render("adminlogin.ejs",{msg:"invalid username and password"});
         }
      }else{
         res.render("adminlogin.ejs",{msg:"invalid username and password"});
      }
    }).catch((err)=>{
         console.error("Admin login failed:", err);
         res.status(500).render("error.ejs");
    });
});

exports.viewuseradmin = ((req, res) => {
  if(req.session.isadmin){
    renderAdminDashboard(res);
  }
});

const renderAdminUsers=(res)=>{
  return Promise.resolve().then(()=>adminmodel.viewalluser()).then((users)=>{
    const userRows=Array.isArray(users) ? users : [];
    const viewuserdata=userRows.map(publicUserProfile);
    res.render("adminusers.ejs",{viewuserdata,usersError:false});
  }).catch((err)=>{
    console.error("Admin users lookup failed:", err);
    res.status(500).render("adminusers.ejs",{viewuserdata:[],usersError:true});
  });
};

exports.viewadminusers = ((req, res) => {
  if(req.session.isadmin){
    renderAdminUsers(res);
  }
});

exports.deleteadmin=((req,res)=>{
  let userid=req.query.userid;
  let deluser=adminmodel.admindelete(userid);
      deluser.then((deluse)=>{
        renderAdminDashboard(res);
      }).catch((err)=>{
        console.error("Admin user delete failed:", err);
        renderAdminDashboard(res);
      });
});


exports.updateadmin=((req,res)=>{
  let userid=req.query.userid;
   let userupda=adminmodel.updateuser(userid);
   userupda.then((userupdatedata)=>{
   res.render("updateadmin.ejs",{userupda:userupdatedata});

   }).catch((err)=>{
   console.error("Update admin lookup failed:", err);
   res.status(500).render("updateadmin.ejs",{userupda:[]});
  
   });
});

exports.finalupdateadmin=((req,res)=>{
let {username,password,confirmpassword,contact,city,uid}=req.body;
let finalup=adminmodel.finalupdateuser(username,password,confirmpassword,contact,city,uid);
    finalup.then((userup)=>{
      renderAdminDashboard(res);
    }).catch((err)=>{
      console.error("Admin user update failed:", err);
      renderAdminDashboard(res);
    });
});
// movie section
exports.addmovie=((req,res)=>{
   res.render("movie.ejs",{msg:""});
});
//usermovie 
exports.usermovies = (req, res) => {
  let allMovies = adminmodel.getAllMovies(); // ✅ Fetch movie details
  
  allMovies.then((movies) => {
    res.json(movies); // ✅ Send JSON response
  }).catch((err) => {
    res.status(500).json({ error: "Error fetching movies" });
  });
};

exports.savemovie=((req,res)=>{
   let{title,description,release_date,genre,director,language,country,budget,revenue,runtime,poster_url,trailer_url,movie_url}=req.body;

   let savemovi=adminmodel.savemoviee(title,description,release_date,genre,director,language,country,budget,revenue,runtime,poster_url,trailer_url,movie_url);
       savemovi.then((savemove)=>{
        res.render("movie.ejs",{msg:"movie details saved"});
       
       }).catch((err)=>{
        res.render("movie.ejs",{msg:"movie details not saved"});
        
       });
});


exports.viewmovie=((req,res)=>{
  let viewmovie=adminmodel.viewmovie();
  viewmovie.then((viewmo)=>{
    res.render("viewmovie.ejs",{viewm:viewmo});
  }).catch((err)=>{
    console.error("Admin movie library lookup failed:", err);
    res.status(500).render("viewmovie.ejs",{viewm:[]});
  });
});

exports.userviewmovie=((req,res)=>{
  let viewmovie=adminmodel.viewmovie();
  viewmovie.then((viewmo)=>{
    res.render("usermovieview.ejs",{viewm:viewmo});
  }).catch((err)=>{
    console.error("Movie library lookup failed:", err);
    res.status(500).render("usermovieview.ejs",{viewm:[],loadError:true});
  });
});

exports.moviesearch=((req,res)=>{
  let searchname=req.query.sm;
  let searchobj=adminmodel.searchmovie(searchname);
      searchobj.then((seaobj)=>{
       res.send(seaobj);
      }).catch((err)=>{
        console.error("Movie search failed:", err);
        res.status(500).json({ error: "Error searching movies" });
      });
});

exports.deletemovies=((req,res)=>{
  let mid=req.query.mid;
    let delobj=adminmodel.deletemovie(mid);
        delobj.then((del)=>{
        let viewmovie=adminmodel.viewmovie();
        viewmovie.then((viewmo)=>{
        res.render("viewmovie.ejs",{viewm:viewmo});
        }).catch((err)=>{
        console.error("Movie library lookup after delete failed:", err);
        res.status(500).render("viewmovie.ejs",{viewm:[]});
        });
        }).catch((err)=>{
         console.error("Movie delete failed:", err);
         res.status(500).render("viewmovie.ejs",{viewm:[]});
        });
});

exports.updatemovie=((req,res)=>{
 let mid=req.query.mid;
 let updateobj=adminmodel.updatemovie(mid);
     updateobj.then((updamove)=>{
     res.render("updatemovie.ejs",{upmove:updamove,msg:""});
     }).catch((err)=>{
      console.error("Update movie lookup failed:", err);
      res.status(500).render("updatemovie.ejs",{upmove:[{}],msg:""});
     });

});

exports.finalupdatemovie=((req,res)=>{
 let{title,description,release_date,genre,director,language,country,budget,revenue,runtime,poster_url,trailer_url,movie_url,mid}=req.body;
 let finalmove=adminmodel.finalupdate(title,description,release_date,genre,director,language,country,budget,revenue,runtime,poster_url,trailer_url,movie_url,mid);
     finalmove.then((finalmovee)=>{
      let updateobj=adminmodel.updatemovie(mid);
     updateobj.then((updamove)=>{
     res.render("updatemovie.ejs",{upmove:updamove,msg:"update successfully"});
     }).catch((err)=>{
      console.error("Movie lookup after update failed:", err);
      res.status(500).render("updatemovie.ejs",{upmove:[req.body],msg:"update successfully"});
     });
     }).catch((err)=>{
     console.error("Movie update failed:", err);
     res.status(500).render("updatemovie.ejs",{upmove:[req.body],msg:"update not successfully"});
     });
});

//ratinguser
exports.ratinguser=((req,res)=>{
  let mid=req.query.mid;
  let viewmovierate=adminmodel.ratingmovie(mid);
  let uid=req.session.user_id;
  let username=req.session.usernamee;
      viewmovierate.then((viewrate)=>{
          res.render("rateform.ejs",{ratemove:viewrate,uid,username,msg:""});

      }).catch((err)=>{
          console.error("Rating form movie lookup failed:", err);
          res.status(500).render("rateform.ejs",{ratemove:[],uid,username,msg:""});
      });
  
});

exports.saverating=((req,res)=>{
  let {uid,mid,rating,review}=req.body;
  let useri=req.session.user_id;
  let username=req.session.usernamee;
  let saverate=adminmodel.saverating(uid,mid,rating,review);
      saverate.then((savere)=>{
        let mid=req.query.mid;
        let viewmovierate=adminmodel.ratingmovie(mid);
      viewmovierate.then((viewrate)=>{
          res.render("rateform.ejs",{ratemove:viewrate,uid:useri,username,msg:"rating submit"});

      }).catch((err)=>{
          console.error("Rating form movie lookup after save failed:", err);
          res.status(500).render("rateform.ejs",{ratemove:[],uid:useri,username,msg:"rating not submit"});
      });
      }).catch((err)=>{
         console.error("Rating save failed:", err);
         res.status(500).render("rateform.ejs",{ratemove:[],uid:req.session.user_id,username:req.session.usernamee,msg:"rating not submit"});
      });

});

exports.reviewmovie=((req,res)=>{
  let reviewmove=adminmodel.viewreview();
      reviewmove.then((ratemove)=>{
      res.render("review.ejs",{viewrate:ratemove});
      }).catch((err)=>{
      console.error("Reviews lookup failed:", err);
      res.status(500).render("review.ejs",{viewrate:[]});
      });
});

//watchlist
exports.watchlist=((req,res)=>{
  let mid=req.query.mid;
  let watchobj=adminmodel.updatemovie(mid);
      let useri=req.session.user_id;
      let user=req.session.usernamee;
     
      watchobj.then((watch)=>{
        res.render("watchlist.ejs",{wamove:watch,id:useri,name:user,msg:""});
      }).catch((err)=>{
          console.error("Watchlist movie lookup failed:", err);
         res.status(500).render("watchlist.ejs",{wamove:[],id:useri,name:user,msg:""});
      });

});

exports.savewatchlistt=((req,res)=>{
  let {uid,mid}=req.body;
  let useri=req.session.user_id;
  let user=req.session.usernamee;
   let savewatch=adminmodel.savewatch(uid,mid);
       savewatch.then((sawa)=>{
        
      let watchobj=adminmodel.viewmovie();
      watchobj.then((watch)=>{
        res.render("watchlist.ejs",{wamove:watch,id:useri,name:user,msg:"watchlist submit"});
      }).catch((err)=>{
        console.error("Watchlist movie lookup after save failed:", err);
         res.status(500).render("watchlist.ejs",{wamove:[],id:useri,name:user,msg:"not save"});

      });
    }).catch((err)=>{
      console.error("Watchlist save failed:", err);
         res.status(500).render("watchlist.ejs",{wamove:[],id:useri,name:user,msg:"not save"});
    });
});

exports.viewwatchlist=((req,res)=>{
let userwatchid=req.session.user_id;
let viewwatchobj=adminmodel.viewwatchlist(userwatchid);
    viewwatchobj.then((viewwa)=>{
     res.render("viewuserwatch.ejs",{viewatch:viewwa});
    }).catch((err)=>{
      console.error("Watchlist lookup failed:", err);
      res.status(500).render("viewuserwatch.ejs",{viewatch:[],loadError:true});
    });

});
exports.deletewatchlist=((req,res)=>{
  let mid=req.query.mid;
  let useid=req.session.user_id;
  let delwatch=adminmodel.delewat(mid,useid);
      delwatch.then((delwa)=>{
        let userwatchid=req.session.user_id;
        let viewwatchobj=adminmodel.viewwatchlist(userwatchid);
      viewwatchobj.then((viewwa)=>{
     res.render("viewuserwatch.ejs",{viewatch:viewwa});
    }).catch((err)=>{
      console.error("Watchlist lookup after delete failed:", err);
      res.status(500).render("viewuserwatch.ejs",{viewatch:[],loadError:true});
    });
      }).catch((err)=>{
        console.error("Watchlist delete failed:", err);
        res.status(500).render("viewuserwatch.ejs",{viewatch:[],loadError:true});
      });

});

exports.addrecommend=((req,res)=>{
 let mid=req.query.mid;
  let addrecomm=adminmodel.updatemovie(mid);
      addrecomm.then((adreco)=>{
      let recommenduserid=req.session.user_id;
      let recommendusername=req.session.usernamee; 
       res.render("addrecommend.ejs",{adre:adreco,id:recommenduserid,name:recommendusername,msg:""});
      }).catch((err)=>{
         console.error("Recommendation form movie lookup failed:", err);
         res.status(500).render("addrecommend.ejs",{adre:[],id:req.session.user_id,name:req.session.usernamee,msg:""});
      });
});

exports.saverecommend=((req,res)=>{
  let {uid,mid}=req.body;
  let recommenduserid=req.session.user_id;
  let recommendusername=req.session.usernamee;
  let saverecommobj=adminmodel.addrecommend(uid,mid);
      saverecommobj.then((recomove)=>{
       let mid=req.query.mid;
      let addrecomm=adminmodel.updatemovie(mid);
      addrecomm.then((adreco)=>{
       res.render("addrecommend.ejs",{adre:adreco,id:recommenduserid,name:recommendusername,msg:"recommended"});
      }).catch((err)=>{
        console.error("Movie lookup after recommendation failed:", err);
        res.status(500).render("addrecommend.ejs",{adre:[],id:recommenduserid,name:recommendusername,msg:"not recommended"});
      });

      }).catch((err)=>{
        console.error("Recommendation save failed:", err);
        res.status(500).render("addrecommend.ejs",{adre:[],id:recommenduserid,name:recommendusername,msg:"not recommended"});
      });
});


exports.viewreco=((req,res)=>{
  let viewreco=adminmodel.viewrecommended();
      viewreco.then((viewre)=>{
      res.render("viewrecommendedmovie.ejs",{viewreco:viewre});
      }).catch((err)=>{
      console.error("Recommendations lookup failed:", err);
      res.status(500).render("viewrecommendedmovie.ejs",{viewreco:[],loadError:true});
      });
});

//smart search
const axios = require("axios");
require("dotenv").config();


exports.smartsearch = async (req, res) => {
    try {
        const movieId = req.query.id || "550"; // Default movie ID
        const apiKey = process.env.TMDB_API_KEY;

        if (!apiKey) {
            throw new Error("API key missing! Check your .env file.");
        }

        const url = `https://api.themoviedb.org/3/movie/${movieId}/recommendations?api_key=${apiKey}&language=en-US&page=1`;

        const response = await axios.get(url);
        const movies = response.data.results || [];

        res.render("smartsearch", { movies: movies, query: "", errorMsg: movies.length === 0 ? "No recommendations found." : "" });
    } catch (error) {
        console.error("Error fetching movie recommendations:", error.message);
        res.render("smartsearch", { movies: [], query: "", errorMsg: "Failed to fetch movie recommendations. Try again later!" });
    }
};

exports.searchMovies = async (req, res) => {
    const query = req.query.q || ""; // Get search query from user input
    try {
        const apiKey = process.env.TMDB_API_KEY;

        if (!query) {
            return res.render("smartsearch", { movies: [], query: "", errorMsg: "Please enter a movie name or genre." });
        }

        const url = `https://api.themoviedb.org/3/search/movie?api_key=${apiKey}&query=${encodeURIComponent(query)}&language=en-US&page=1`;

        const response = await axios.get(url);
        const movies = response.data.results || [];

        res.render("smartsearch", { movies: movies, query: query, errorMsg: movies.length === 0 ? "No movies found. Try another search!" : "" });
    } catch (error) {
        console.error("Error fetching movies:", error.message);
        res.render("smartsearch", { movies: [], query: query, errorMsg: "Failed to fetch movie recommendations. Please try again later." });
    }
};

exports.home2=((req,res)=>{
  res.render("homeanimation.ejs");
})

exports.privacypolicy=((req,res)=>{
 res.render("privacyandpolicy.ejs");
});

exports.aboutus=((req,res)=>{
 res.render("aboutus.ejs");
});