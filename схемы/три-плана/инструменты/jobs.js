const {VIEWS:V}=require("../site/plans.js");
const J=[];for(const y of [1898,1943])for(const k in V)V[k].forEach((c,i)=>{if(y===1898||!i)J.push([({A:"a","Б":"b","В":"v"})[k]+(i?"p"+(i+1):y),k,y,c])});console.log(JSON.stringify(J));
