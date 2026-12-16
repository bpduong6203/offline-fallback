// QR v2-L, byte mode, one Reed-Solomon block, mask 0. Only the public ID is encoded.
export const qrClient=String.raw`
function qr(id){
 const bits=[];
 const put=(n,k)=>{for(let i=k-1;i>=0;i--)bits.push(n>>i&1)};
 put(4,4);put(32,8);
 for(const c of id)put(c.charCodeAt(0),8);
 put(0,4);
 const data=Array.from({length:34},(_,i)=>bits.slice(i*8,i*8+8).reduce((n,x)=>n*2+x,0));
 function mul(a,b){
  let n=0;
  for(;b;b>>=1){if(b&1)n^=a;a=(a<<1)^((a&128)?285:0);}
  return n;
 }
 let gen=[1],root=1;
 for(let i=0;i<10;i++){
  gen=[...gen,0].map((x,j)=>x^mul(gen[j-1]||0,root));root=mul(root,2);
 }
 const rem=data.concat(Array(10).fill(0));
 for(let i=0;i<34;i++){const factor=rem[i];gen.forEach((x,j)=>rem[i+j]^=mul(x,factor));}
 rem.slice(34).forEach(x=>put(x,8));
 const grid=Array.from({length:25},()=>Array(25).fill(null));
 function square(x,y,r,white){
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
   if(grid[y+j]?.[x+i]===undefined)continue;
   grid[y+j][x+i]=!white.includes(Math.max(Math.abs(i),Math.abs(j)));
  }
 }
 square(3,3,4,[2,4]);square(21,3,4,[2,4]);square(3,21,4,[2,4]);square(18,18,2,[1]);
 for(let i=8;i<=16;i++)grid[6][i]=grid[i][6]=i%2===0;
 for(let i=0;i<15;i++){
  const v=!!(0x77c4>>i&1);
  if(i<8)grid[i<6?i:i+1][8]=grid[8][24-i]=v;
  else grid[8][i===8?7:14-i]=grid[10+i][8]=v;
 }
 grid[17][8]=true;
 let k=0,up=true;
 for(let x=24;x>0;x-=2){
  if(x===6)x--;
  for(let i=0;i<25;i++)for(let j=x;j>=x-1;j--){
   const y=up?24-i:i;
   if(grid[y][j]===null)grid[y][j]=!!((bits[k++]||0)^((y+j)%2===0));
  }
  up=!up;
 }
 const canvas=document.createElement('canvas');canvas.width=canvas.height=264;
 const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,264,264);ctx.fillStyle='#112846';
 grid.forEach((row,y)=>row.forEach((v,x)=>{if(v)ctx.fillRect((4+x)*8,(4+y)*8,8,8)}));
 return canvas;
}
`;
