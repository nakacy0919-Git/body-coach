/* GPS math and filtered distance accumulation. Coordinates are kept in memory only. */
(function(root){
'use strict';
const R=6371008.8, rad=n=>n*Math.PI/180;
function haversine(a,b){
  const dlat=rad(b.lat-a.lat),dlng=rad(b.lng-a.lng);
  const sinLat=Math.sin(dlat/2),sinLng=Math.sin(dlng/2);
  const q=sinLat*sinLat+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*sinLng*sinLng;
  return R*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,q))));
}
function positionPoint(p){
  const c=p?.coords||{};
  return {lat:c.latitude,lng:c.longitude,accuracy:c.accuracy,time:p?.timestamp,speed:typeof c.speed==='number'&&Number.isFinite(c.speed)&&c.speed>=0?c.speed:null};
}
class DistanceTracker{
  constructor(mode){this.mode=mode;this.distance=0;this.hasFix=false;this.hasMeasurement=false;this.anchor=null;this.lastTime=null;this.lastAccuracy=null;this.incomplete=false;}
  breakSegment(incomplete=true){this.anchor=null;this.lastTime=null;if(incomplete)this.incomplete=true;}
  add(p,now=Date.now()){
    const x=positionPoint(p);
    if(![x.lat,x.lng,x.accuracy,x.time].every(Number.isFinite)||Math.abs(x.lat)>90||Math.abs(x.lng)>180||x.accuracy<0||x.time>now+5000||now-x.time>15000)return {status:'stale',accuracy:null};
    if(this.lastTime!==null&&x.time<=this.lastTime)return {status:'duplicate',accuracy:this.lastAccuracy};
    this.lastAccuracy=x.accuracy;
    if(x.accuracy>50){
      this.breakSegment(true);
      return {status:'weak',accuracy:x.accuracy};
    }
    if(!this.anchor){this.anchor=x;this.lastTime=x.time;this.hasFix=true;return {status:'fix',accuracy:x.accuracy,distance:this.distance};}
    const gap=x.time-this.lastTime;
    this.lastTime=x.time;
    if(gap>30000){this.breakSegment(true);this.anchor=x;this.lastTime=x.time;return {status:'gap',accuracy:x.accuracy};}
    const elapsed=(x.time-this.anchor.time)/1000;
    const movement=haversine(this.anchor,x);
    const threshold=Math.max(3,Math.min(14,(x.accuracy+this.anchor.accuracy)*.45));
    const speedLimit=this.mode==='walk'?4.5:12;
    // Suppress stationary jitter and implausibly large position jumps.
    if(x.speed!==null&&x.speed<.35&&movement<threshold*1.8){this.hasMeasurement=true;return {status:'stationary',accuracy:x.accuracy};}
    if(movement<threshold){this.hasMeasurement=true;return {status:'stationary',accuracy:x.accuracy};}
    if(elapsed<=0||movement>speedLimit*elapsed+Math.max(8,x.accuracy+this.anchor.accuracy)){
      this.breakSegment(true);this.anchor=x;this.lastTime=x.time;return {status:'jump',accuracy:x.accuracy};
    }
    this.hasMeasurement=true;this.distance+=movement;this.anchor=x;
    return {status:'moving',accuracy:x.accuracy,distance:this.distance};
  }
}
const api={haversine,DistanceTracker};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BodyCoachOutdoor=api;
})(globalThis);
