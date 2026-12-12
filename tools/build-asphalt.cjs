// Writes public/asphalt.webp, a tile of generated noise (no photo source). Needs: npm i --no-save sharp. Run: node tools/build-asphalt.cjs public/asphalt.webp
const sharp=require("sharp");const n=320;let a=12345;const r=()=>(a=(a*16807)%2147483647)/2147483647;
const b=Buffer.alloc(n*n*4);
for(let i=0;i<n*n;i++){const v=r();const light=v>.5;b[i*4]=b[i*4+1]=b[i*4+2]=light?235:0;b[i*4+3]=v>.985?58:v<.02?80:Math.floor(r()*20)}
sharp(b,{raw:{width:n,height:n,channels:4}}).webp({quality:60,alphaQuality:60}).toFile(process.argv[2]).then(i=>console.log(i.size));
