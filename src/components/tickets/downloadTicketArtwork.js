import QRCode from "qrcode";
// Poster palette: deep emerald with gold, cream stub.
const GOLD="#e8c46a", GOLD_HI="#fff0b8", GOLD_LO="#b98a2e", CREAM="#fbf4df", EM_DK="#06261b", EM_MID="#0f5a3c", EM_LT="#177a52", TEXT="#f6efd8", MUTED="#bcd6c3";
const SERIF="Cinzel, Georgia, serif", BODY="'Cormorant Garamond', Georgia, serif", SCRIPT="'Great Vibes', 'Brush Script MT', cursive";

async function loadFonts(){
  if(!document.fonts?.load)return;
  try{await Promise.all(["700 40px Cinzel","500 40px Cinzel","italic 600 30px 'Cormorant Garamond'","600 30px 'Cormorant Garamond'","120px 'Great Vibes'"].map(f=>document.fonts.load(f)))}catch{}
}

// Draws the admission pass: emerald ticket with a gold frame, a details block, the
// welcome message and a cream stub with the QR. Corners and notches are transparent.
export async function renderTicketCanvas(event,ticket,message){
  await loadFonts();
  const W=1776,H=1020,split=1330,cx=1553;
  const canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;
  const c=canvas.getContext("2d");if(!c)throw new Error("Could not create ticket image.");
  const spaced=(px)=>{if("letterSpacing" in c)c.letterSpacing=px+"px"};
  const paid=ticket.payment_status==="paid"||ticket.payment_status==="confirmed";
  const goldGrad=(x0,y0,x1,y1)=>{const g=c.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,GOLD_HI);g.addColorStop(.5,GOLD);g.addColorStop(1,GOLD_LO);return g};
  c.save();c.beginPath();c.roundRect(0,0,W,H,36);c.clip();

  // ---- main face: emerald
  const bg=c.createLinearGradient(0,0,split,H);bg.addColorStop(0,EM_LT);bg.addColorStop(.45,EM_MID);bg.addColorStop(1,EM_DK);
  c.fillStyle=bg;c.fillRect(0,0,split,H);
  // soft fabric-like contour lines
  c.strokeStyle="rgba(255,255,255,.05)";c.lineWidth=2;
  for(let i=0;i<16;i++){c.beginPath();for(let x=0;x<=split;x+=24){const y=80+i*64+Math.sin(x/170+i*.6)*26;x?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}
  // gold double frame
  c.strokeStyle=goldGrad(0,0,split,H);c.lineWidth=4;c.beginPath();c.roundRect(30,30,split-60,H-60,20);c.stroke();
  c.lineWidth=1.5;c.beginPath();c.roundRect(42,42,split-84,H-84,14);c.stroke();

  // ---- header
  c.textAlign="center";const mx=(split)/2;
  c.fillStyle=GOLD;c.font="500 25px "+SERIF;spaced(5);c.fillText("SCHOOL OF HEALTH SCIENCES",mx,106,1100);spaced(0);
  c.font="italic 600 30px "+BODY;c.fillStyle="#d9ead9";c.fillText("Murang’a University of Technology",mx,146,1100);
  c.fillStyle=goldGrad(0,150,0,330);c.textAlign="left";
  c.font="190px "+SCRIPT;const gw=c.measureText("Gala").width;
  c.font="700 62px "+SERIF;spaced(10);const nw=c.measureText("NIGHT").width;spaced(0);
  const gap=34,x0=mx-(gw+gap+nw)/2;
  c.font="190px "+SCRIPT;c.fillText("Gala",x0,318);
  c.font="700 62px "+SERIF;spaced(10);c.fillText("NIGHT",x0+gw+gap,318);spaced(0);c.textAlign="center";
  c.font="italic 600 36px "+BODY;c.fillStyle=TEXT;c.fillText("“Healing Hands, Elegant Hearts”",mx,382,1100);
  // gold divider with diamond
  c.strokeStyle=GOLD;c.lineWidth=2;c.beginPath();c.moveTo(150,420);c.lineTo(mx-26,420);c.moveTo(mx+26,420);c.lineTo(split-150,420);c.stroke();
  c.fillStyle=GOLD;c.beginPath();c.moveTo(mx,404);c.lineTo(mx+14,420);c.lineTo(mx,436);c.lineTo(mx-14,420);c.closePath();c.fill();

  // ---- details row (date / time / venue)
  const cols=[["DATE","Fri 19 March 2027"],["TIME","6 PM till late"],["VENUE","Stanley Havens Hotel"]];
  const colW=(split-200)/3;
  cols.forEach(([k,v],i)=>{const x=100+colW*i+colW/2;
    c.fillStyle=GOLD;c.font="700 18px "+SERIF;spaced(4);c.fillText(k,x,472);spaced(0);
    c.fillStyle=TEXT;c.font="600 36px "+BODY;c.fillText(v,x,516,colW-30);
    if(i)  {c.strokeStyle="rgba(232,196,106,.45)";c.lineWidth=1.5;c.beginPath();c.moveTo(100+colW*i,450);c.lineTo(100+colW*i,530);c.stroke()}
  });

  // ---- guest card
  c.fillStyle="rgba(3,28,19,.78)";c.beginPath();c.roundRect(96,560,split-192,300,18);c.fill();
  c.strokeStyle=goldGrad(96,560,split-96,860);c.lineWidth=3;c.stroke();
  c.textAlign="left";
  const chip=ticket.ticketType.toUpperCase();c.font="700 20px "+SERIF;spaced(3);
  const chipW=c.measureText(chip).width+44;
  c.fillStyle=goldGrad(130,584,130+chipW,626);c.beginPath();c.roundRect(130,584,chipW,42,21);c.fill();
  c.fillStyle=EM_DK;c.fillText(chip,152,613);spaced(0);
  c.fillStyle=MUTED;c.font="600 24px "+SERIF;spaced(2);
  c.fillText((ticket.department+"  ·  "+ticket.ticketId).toUpperCase(),130+chipW+24,613,split-260-chipW-24);spaced(0);
  c.fillStyle="#fffbe9";c.font="700 66px "+SERIF;c.fillText(ticket.fullName.slice(0,28),128,712,split-256);
  c.strokeStyle="rgba(232,196,106,.4)";c.lineWidth=1.5;c.beginPath();c.moveTo(130,738);c.lineTo(split-130,738);c.stroke();
  c.fillStyle="#e6f0e4";c.font="italic 600 31px "+BODY;
  drawWrappedText(c,message,130,784,split-260,40,2);
  // dress code strip
  c.textAlign="center";c.fillStyle=GOLD;c.font="700 20px "+SERIF;spaced(4);
  c.fillText("DRESS CODE: FORMAL VOGUE & A TOUCH OF WHITE",mx,920,split-160);spaced(0);

  if(!paid){c.save();c.fillStyle="#8a2c1f";c.beginPath();c.roundRect(96,950,split-192,34,8);c.fill();c.fillStyle="#fff";c.font="700 18px Arial";spaced(1);c.fillText("PAYMENT PENDING · NOT VALID FOR ENTRY",mx,973);spaced(0);c.restore()}

  // ---- stub: cream
  c.fillStyle=CREAM;c.fillRect(split,0,W-split,H);
  c.strokeStyle="#c9a24a";c.lineWidth=3;c.beginPath();c.roundRect(split+30,30,W-split-60,H-60,16);c.stroke();
  // perforation
  c.fillStyle="#b9953f";for(let y=70;y<H-60;y+=26){c.beginPath();c.arc(split,y,4,0,Math.PI*2);c.fill()}
  c.textAlign="center";c.fillStyle=EM_MID;c.font="700 38px "+SERIF;spaced(8);c.fillText("ADMIT",cx,138);c.fillText("ONE",cx,186);spaced(0);
  c.fillStyle=EM_DK;c.beginPath();c.roundRect(cx-165,226,330,330,18);c.fill();
  c.fillStyle="#fff";c.beginPath();c.roundRect(cx-150,241,300,300,10);c.fill();
  const qr=await QRCode.toDataURL(ticket.token,{width:300,margin:1,errorCorrectionLevel:"H",color:{dark:"#06261b",light:"#ffffff"}});
  c.drawImage(await loadImage(qr),cx-140,251,280,280);
  c.fillStyle=EM_MID;c.font="700 22px "+SERIF;spaced(4);c.fillText("SCAN AT THE DOOR",cx,606);spaced(0);
  c.fillStyle=EM_DK;c.font="700 40px "+SERIF;spaced(2);c.fillText(ticket.ticketId,cx,672);spaced(0);
  c.fillStyle="#6b5a2a";c.font="700 22px "+SERIF;spaced(3);c.fillText(ticket.guestCount+" "+(ticket.guestCount===1?"ADMISSION":"ADMISSIONS"),cx,718);spaced(0);
  c.fillStyle=goldGrad(cx-60,0,cx+60,0);c.fillRect(cx-60,750,120,3);
  c.fillStyle="#6f6a55";c.font="italic 600 24px "+BODY;c.fillText("Keep this pass ready on arrival",cx,800);
  c.fillStyle="#6f6a55";c.font="600 20px "+BODY;c.fillText("shsgalanight@gmail.com",cx,H-86);

  // ---- ticket notches (transparent)
  c.globalCompositeOperation="destination-out";[0,H].forEach(y=>{c.beginPath();c.arc(split,y,30,0,Math.PI*2);c.fill()});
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
