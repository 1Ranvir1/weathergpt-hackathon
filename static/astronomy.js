// SunCalc input/output uses UTC instants. Swift supplies the selected local-day boundaries.
function weatherAstronomy(now, start, end, lat, lon) {
    var rad = 180 / Math.PI;
    var sun = SunCalc.getPosition(new Date(now),lat,lon);
    var moon = SunCalc.getMoonPosition(new Date(now),lat,lon);
    var phase = SunCalc.getMoonIllumination(new Date(now));
    function crossings(lunar) {
        function alt(t) { return (lunar ? SunCalc.getMoonPosition(new Date(t),lat,lon).altitude : SunCalc.getPosition(new Date(t),lat,lon).altitude) * rad - (lunar ? .133 : -.833); }
        var rise=null,set=null,previous=start,old=alt(start),min=old,max=old;
        for(var next=start+600000;previous<end;next+=600000) {
            next=Math.min(next,end);var current=alt(next);min=Math.min(min,current);max=Math.max(max,current);
            if((old<0&&current>=0)||(old>=0&&current<0)) {
                var lo=previous,hi=next;for(var j=0;j<24;j++){var mid=(lo+hi)/2;if((alt(mid)>=0)===(old>=0))lo=mid;else hi=mid;}
                if(current>=0)rise=(lo+hi)/2;else set=(lo+hi)/2;
            }
            previous=next;old=current;
        }
        return {rise:rise,set:set,alwaysUp:min>0,alwaysDown:max<0};
    }
    var rising=SunCalc.getPosition(new Date(now+60000),lat,lon).altitude>sun.altitude;
    return JSON.stringify({sunAltitude:sun.altitude*rad, sunAzimuth:(sun.azimuth*rad+180)%360, moonAltitude:moon.altitude*rad, moonAzimuth:(moon.azimuth*rad+180)%360, fraction:phase.fraction,phase:phase.phase,rising:rising,sun:crossings(false),moon:crossings(true)});
}
function weatherPhases(now) {
    var entries=[];
    for(var index=0;index<8;index++) {
        var target=index/8, previous=now, old=SunCalc.getMoonIllumination(new Date(now)).phase;
        var goal=target<=old?target+1:target, unwrapped=old, answer=null;
        for(var step=1;step<=160;step++) {
            var next=now+step*21600000,phase=SunCalc.getMoonIllumination(new Date(next)).phase,delta=phase-old;if(delta<-.5)delta+=1;
            var value=unwrapped+delta;
            if(value>=goal) {var lo=previous,hi=next,base=unwrapped,oldPhase=old;for(var j=0;j<24;j++){var mid=(lo+hi)/2,mp=SunCalc.getMoonIllumination(new Date(mid)).phase,d=mp-oldPhase;if(d<-.5)d+=1;if(base+d<goal)lo=mid;else hi=mid;}answer=(lo+hi)/2;break;}
            old=phase;unwrapped=value;previous=next;
        }
        entries.push({phase:index/8,time:answer});
    }
    return JSON.stringify(entries);
}
