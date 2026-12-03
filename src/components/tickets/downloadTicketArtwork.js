import QRCode from "qrcode";
const DATE_CHIP="FRI 12 MARCH 2027 · 6 PM";
const VENUE_CHIP="STANLEY HAVENS HOTEL";
const DRESS_CHIP="FORMAL VOGUE & A TOUCH OF WHITE";
const LIME="#d6ff3f", INK="#0a0f0c", PANEL="#121913", LINE="#46564b", TEXT="#f6f7f2", MUTED="#a9b3ab";

// Draws the admission pass (near-black with lime accents, matching the app's look).
// Corners and ticket notches are transparent.
export async function renderTicketCanvas(event,ticket,message){
  const W=1776,H=1020,split=1320,cx=1548;
  const canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;
  const c=canvas.getContext("2d");if(!c)throw new Error("Could not create ticket image.");
  const spaced=(px)=>{if("letterSpacing" in c)c.letterSpacing=px+"px"};
  const paid=ticket.payment_status==="paid"||ticket.payment_status==="confirmed";
  c.save();c.beginPath();c.roundRect(0,0,W,H,40);c.clip();
  // face
  c.fillStyle=INK;c.fillRect(0,0,W,H);
  const glow=c.createRadialGradient(1050,160,0,1050,160,760);glow.addColorStop(0,"rgba(214,255,63,.09)");glow.addColorStop(1,"rgba(214,255,63,0)");c.fillStyle=glow;c.fillRect(0,0,split,H);
  c.fillStyle="rgba(255,255,255,.07)";for(let x=40;x<split;x+=30)for(let y=40;y<H;y+=30){c.fillRect(x,y,2,2)}
  // header
  c.fillStyle=LIME;c.beginPath();c.roundRect(74,66,14,48,7);c.fill();
  c.textAlign="left";spaced(1);c.fillStyle="#dfe3de";c.font="700 24px Arial";c.fillText("MURANG’A UNIVERSITY  /  SCHOOL OF HEALTH SCIENCES",112,100,1160);spaced(0);
  c.fillStyle=LIME;c.font="700 38px Arial";c.fillText("SHS",76,196);
  c.fillStyle=TEXT;c.font="700 176px Georgia";c.fillText("Gala",70,352);
  c.fillStyle=LIME;c.beginPath();c.roundRect(78,378,300,9,4.5);c.fill();
  spaced(2);c.fillStyle=TEXT;c.font="700 44px Arial";c.fillText("HEALING HANDS. ELEGANT HEARTS.",76,462,1160);spaced(0);
  // chips
  let x=76;c.font="700 18px Arial";spaced(1);
  for(const label of [DATE_CHIP,VENUE_CHIP,DRESS_CHIP]){
    const w=c.measureText(label).width+66;
    c.fillStyle="#131a15";c.beginPath();c.roundRect(x,498,w,46,23);c.fill();
    c.strokeStyle="#3c4a41";c.lineWidth=2;c.stroke();
    c.fillStyle=LIME;c.beginPath();c.arc(x+24,521,6,0,Math.PI*2);c.fill();
    c.fillStyle=TEXT;c.fillText(label,x+42,527);
    x+=w+16;
  }
  spaced(0);
  if(!paid){c.fillStyle="#8a2c1f";c.beginPath();c.roundRect(76,562,560,42,10);c.fill();c.fillStyle="#fff";c.font="700 19px Arial";c.fillText("PAYMENT PENDING · NOT VALID FOR ENTRY",96,590,520)}
  // guest card with lime offset shadow
  c.fillStyle=LIME;c.beginPath();c.roundRect(86,652,1176,300,24);c.fill();
  c.fillStyle=PANEL;c.beginPath();c.roundRect(74,640,1176,300,24);c.fill();c.strokeStyle=LINE;c.lineWidth=2;c.stroke();
  spaced(2);c.font="700 20px Arial";
  const chip=ticket.ticketType.toUpperCase(),chipW=c.measureText(chip).width+38;
  c.fillStyle=LIME;c.beginPath();c.roundRect(110,676,chipW,38,19);c.fill();
  c.fillStyle=INK;c.fillText(chip,129,702);
  c.fillStyle=MUTED;c.font="600 20px Arial";
  c.fillText((ticket.department+"   ·   "+ticket.ticketId).toUpperCase(),110+chipW+22,702,1090-chipW-22);spaced(0);
  c.fillStyle=TEXT;c.font="700 68px Georgia";c.fillText(ticket.fullName.slice(0,30),108,800,1090);
  c.fillStyle=MUTED;c.font="italic 500 29px Georgia";
  drawWrappedText(c,message,110,862,1090,40,2);
  // stub
  c.fillStyle="#0e1410";c.fillRect(split,0,W-split,H);
  c.strokeStyle=LINE;c.lineWidth=3;c.setLineDash([10,10]);c.beginPath();c.moveTo(split,34);c.lineTo(split,H-34);c.stroke();c.setLineDash([]);
  c.textAlign="center";spaced(5);c.fillStyle=LIME;c.font="700 26px Arial";c.fillText("ADMIT ONE",cx,170);spaced(0);
  c.fillStyle="#fff";c.beginPath();c.roundRect(1388,236,320,320,24);c.fill();c.strokeStyle=LIME;c.lineWidth=6;c.stroke();
  const qr=await QRCode.toDataURL(ticket.token,{width:300,margin:1,errorCorrectionLevel:"H",color:{dark:"#0a0f0c",light:"#ffffff"}});
  c.drawImage(await loadImage(qr),1403,251,290,290);
  spaced(3);c.fillStyle="#e8ece7";c.font="700 22px Arial";c.fillText("SCAN AT THE DOOR",cx,622);spaced(0);
  c.fillStyle=LIME;c.font="700 36px Arial";c.fillText(ticket.ticketId,cx,684);
  c.fillStyle=MUTED;c.font="600 20px Arial";c.fillText(ticket.guestCount+" "+(ticket.guestCount===1?"ADMISSION":"ADMISSIONS"),cx,728);
  c.fillStyle="#6f7b73";c.font="16px Arial";c.fillText("Keep this pass ready on arrival",cx,H-78);
  // ticket notches (transparent)
  c.globalCompositeOperation="destination-out";[0,H].forEach(y=>{c.beginPath();c.arc(split,y,28,0,Math.PI*2);c.fill()});
  c.restore();
  return canvas;
}
export async function downloadTicketArtwork(event,ticket,message){
  const art=await renderTicketCanvas(event,ticket,message);
  // White backing so corners and notches look clean in chats and image viewers.
  const out=document.createElement("canvas");out.width=art.width;out.height=art.height;
  const o=out.getContext("2d");o.fillStyle="#fff";o.fillRect(0,0,out.width,out.height);o.drawImage(art,0,0);
  const a=document.createElement("a"),slug=event.name.toLowerCase().replace(/[^a-z0-9]+/g,"-");
  a.download=ticket.ticketId+"-"+slug+".png";a.href=out.toDataURL("image/png");a.click();
}
function loadImage(src){return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=src})}
function drawWrappedText(ctx,text,x,y,maxWidth,lineHeight,maxLines){const words=text.split(/\s+/);let line="",count=0;for(const word of words){const next=line?line+" "+word:word;if(ctx.measureText(next).width>maxWidth&&line){ctx.fillText(line,x,y+count*lineHeight,maxWidth);count++;line=word;if(count>=maxLines-1)break}else line=next}if(line)ctx.fillText(line,x,y+count*lineHeight,maxWidth)}
