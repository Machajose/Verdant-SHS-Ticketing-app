import QRCode from "qrcode";
const VENUE_LINE="STANLEY HAVENS HOTEL · MURANG’A";
const DATE_LINE="FRIDAY 12 MARCH 2027 · 6 PM TILL LATE";
export async function renderTicketCanvas(event,ticket,message){
  const canvas=document.createElement("canvas");canvas.width=1776;canvas.height=1020;
  const c=canvas.getContext("2d");if(!c)throw new Error("Could not create ticket image.");
  const split=1320,H=1020,cx=1548,dy=62;
  const spaced=(px)=>{if("letterSpacing" in c)c.letterSpacing=px+"px"};
  c.fillStyle="#fff";c.fillRect(0,0,canvas.width,H);
  // green face
  const face=c.createLinearGradient(0,0,split,H);face.addColorStop(0,"#0a3322");face.addColorStop(.55,"#14593a");face.addColorStop(1,"#0c402a");
  c.fillStyle=face;c.fillRect(0,0,split,H);
  const glow=c.createRadialGradient(1160,0,0,1160,0,520);glow.addColorStop(0,"rgba(124,199,154,.33)");glow.addColorStop(1,"rgba(124,199,154,0)");c.fillStyle=glow;c.fillRect(0,0,split,H);
  c.globalAlpha=.12;c.strokeStyle="#e6f5e9";c.lineWidth=2;
  for(let i=0;i<5;i++){c.beginPath();c.arc(1150,70,150+i*52,0,Math.PI*2);c.stroke()}c.globalAlpha=1;
  // header
  c.textAlign="left";spaced(3);
  c.fillStyle="#fff";c.font="600 23px Arial";c.fillText("MURANG’A UNIVERSITY OF TECHNOLOGY",74,80);
  c.fillStyle="#bfe1ca";c.font="600 19px Arial";c.fillText("SCHOOL OF HEALTH SCIENCES",75,114);
  c.fillStyle="#a9e0bd";c.fillRect(75,140,60,3);
  spaced(4);c.font="600 18px Arial";c.fillText("ANNUAL GALA NIGHT · DRESS CODE: VOGUE & A TOUCH OF WHITE",75,184,1150);
  spaced(0);
  c.fillStyle="#fff";c.font="600 84px Georgia";c.fillText("Healing Hands.",72,274);
  c.fillStyle="#bdecd0";c.font="italic 500 84px Georgia";c.fillText("Elegant Hearts.",72,364);
  spaced(4);c.fillStyle="#e8f6ec";c.font="600 21px Arial";c.fillText(DATE_LINE,76,418);c.fillStyle="#bfe1ca";c.fillText(VENUE_LINE,76,452);spaced(0);
  const paid=ticket.payment_status==="paid"||ticket.payment_status==="confirmed";
  if(!paid){roundRect(c,74,500,520,44,10,"#8a2c1f");c.fillStyle="#fff";c.font="700 19px Arial";c.fillText("PAYMENT PENDING · NOT VALID FOR ENTRY",94,529,480)}
  // guest card (white)
  c.save();c.shadowColor="rgba(3,23,15,.45)";c.shadowBlur=30;c.shadowOffsetY=10;
  const card=c.createLinearGradient(0,600,0,930);card.addColorStop(0,"#fbfdfb");card.addColorStop(1,"#f1f8f3");
  roundRect(c,54,600,1212,330,18,card);c.restore();
  c.save();c.beginPath();c.roundRect(54,600,1212,330,18);c.clip();c.fillStyle="#7cc79a";c.fillRect(54,600,8,330);c.restore();
  // type chip + meta
  spaced(2);c.font="700 20px Arial";
  const chip=ticket.ticketType.toUpperCase(),chipW=c.measureText(chip).width+34;
  roundRect(c,92,642,chipW,34,17,"#14593a");c.fillStyle="#fff";c.fillText(chip,109,666);
  c.fillStyle="#3f6a52";c.font="600 20px Arial";
  c.fillText((ticket.department+"   ·   "+ticket.ticketId).toUpperCase(),92+chipW+22,666,1120-chipW-22);spaced(0);
  c.fillStyle="#0c3a26";c.font="600 66px Georgia";c.fillText(ticket.fullName.slice(0,30),90,772,1130);
  c.fillStyle="#365a47";c.font="italic 500 29px Georgia";
  drawWrappedText(c,message,92,838,1120,42,2);
  // stub
  c.fillStyle="#fff";c.fillRect(split,0,456,H);
  c.strokeStyle="#8cb89c";c.lineWidth=3;c.setLineDash([10,10]);c.beginPath();c.moveTo(split,30);c.lineTo(split,H-30);c.stroke();c.setLineDash([]);
  c.fillStyle="#fff";[0,H].forEach(y=>{c.beginPath();c.arc(split,y,26,0,Math.PI*2);c.fill()});
  c.textAlign="center";spaced(5);
  c.fillStyle="#14593a";c.font="700 24px Arial";c.fillText("ADMIT ONE",cx,112+dy);spaced(0);
  c.fillStyle="#fff";c.fillRect(1388,170+dy,320,320);c.strokeStyle="#14593a";c.lineWidth=4;roundRectStroke(c,1388,170+dy,320,320,18);
  const qr=await QRCode.toDataURL(ticket.token,{width:300,margin:1,errorCorrectionLevel:"H",color:{dark:"#123d2a",light:"#ffffff"}});
  const qrImg=await loadImage(qr);c.drawImage(qrImg,1403,185+dy,290,290);
  spaced(3);c.fillStyle="#14593a";c.font="700 21px Arial";c.fillText("SCAN AT THE DOOR",cx,550+dy);spaced(0);
  c.fillStyle="#263c2e";c.font="700 30px Arial";c.fillText(ticket.ticketId,cx,612+dy);
  c.fillStyle="#65776a";c.font="600 19px Arial";c.fillText(ticket.guestCount+" "+(ticket.guestCount===1?"ADMISSION":"ADMISSIONS"),cx,656+dy);
  c.fillStyle="#8a9a8f";c.font="16px Arial";c.fillText("Please keep this pass ready on arrival",cx,H-76);
  return canvas;
}
export async function downloadTicketArtwork(event,ticket,message){
  const canvas=await renderTicketCanvas(event,ticket,message);
  const a=document.createElement("a"),slug=event.name.toLowerCase().replace(/[^a-z0-9]+/g,"-");
  a.download=ticket.ticketId+"-"+slug+".png";a.href=canvas.toDataURL("image/png");a.click();
}
function loadImage(src){return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=src})}
function roundRect(ctx,x,y,w,h,r,fill){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill()}
function roundRectStroke(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.stroke()}
function drawWrappedText(ctx,text,x,y,maxWidth,lineHeight,maxLines){const words=text.split(/\s+/);let line="",count=0;for(const word of words){const next=line?line+" "+word:word;if(ctx.measureText(next).width>maxWidth&&line){ctx.fillText(line,x,y+count*lineHeight,maxWidth);count++;line=word;if(count>=maxLines-1)break}else line=next}if(line)ctx.fillText(line,x,y+count*lineHeight,maxWidth)}
