// Offline generation of tileable archipelago elevation and sunlit surface atlas.
#include <cstdio>
#include <cmath>
#include <algorithm>
#include <cstdint>
using namespace std;
const int N=2048;
const double pi=3.141592653589793;
float H[N][N]; uint8_t rgb[N][N][3];
double sat(double a){return max(0.,min(1.,a));}
double sc(double x){x=sat(x);return x*x*(3-2*x);}
double lerp(double a,double b,double t){return a+(b-a)*t;}
uint32_t mixbits(uint32_t a){a^=a>>16;a*=0x7feb352d;a^=a>>15;a*=0x846ca68b;a^=a>>16;return a;}
double rnd(int x,int z,int b,int seed=47){return mixbits((x&(b-1))+((z&(b-1))<<16)+seed*87577u)/2147483648.-1.;}
double noise(double x,double z,int b,int seed=47){
  x*=b;z*=b;int i=floor(x),j=floor(z);double a=sc(x-i),c=sc(z-j);
  return lerp(lerp(rnd(i,j,b,seed),rnd(i+1,j,b,seed),a),lerp(rnd(i,j+1,b,seed),rnd(i+1,j+1,b,seed),a),c);
}
float elev(double X,double Z){
  double x=X/32768.,z=Z/32768.;
  double u=x+.065*noise(x,z,4,34)+.013*noise(x,z,16,2)+.0024*noise(x,z,64,94);
  double v=z+.072*noise(x,z,4,7)+.018*noise(x,z,16,22)+.002*noise(x,z,64,36);
  double r=0,a=.84,t=1;
  for(int k=4;k<=2048;k*=2){
    double b=1-abs(noise(u,v,k,4+k)+.175*noise(v,u,k,3));
    b*=b;
    r+=b*a*t;t=.36+.64*sat(b*1.6);a*=.545;
  }
  double coast=420*cos(2*pi*z)+530*sin(6*pi*z)+310*sin(12*pi*z)+275*noise(x,z,16)+95*noise(x,z,64);
  double width=abs(X-coast);
  double mountains=sc((width-540+450*noise(x,z,16,27))/2700);
  double region=cos((z-.11)*2*pi);
  double land=(r*1760+475*noise(u,v,8,66)+560*noise(x,z,4,36)+260*noise(x,z,2,33)+350+region*730)*mountains-440;
  land+=130*(1-mountains)*noise(x,z,16);
  if(width<700)land=min(land,-45.);
  // Runway island
  double strip=sqrt(pow(X*.95,2)+pow(max(abs(Z+9480)-1350.,0.)*1.3,2));
  if(strip<650) land=lerp(20-40*sc((strip-145)/215),land,sc((strip-245)/405));
  return max(-950.,min(3550.,land));
}
float h(int x,int z){return H[z&(N-1)][x&(N-1)];}
uint8_t col(double q){return min(255.,max(0.,q));}
int main(){
#pragma omp parallel for
 for(int j=0;j<N;j++)for(int i=0;i<N;i++)H[j][i]=elev((i-N/2)*16,(j-N/2)*16);
 FILE *f=fopen("/tmp/stratos-h.raw","wb");
 for(int j=0;j<N;j+=2)for(int i=0;i<N;i+=2){int e=round(max(0.f,H[j][i])/16);fputc(e,f);}
 fclose(f);
#pragma omp parallel for
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){
   double x=double(i)/N-.5,z=double(j)/N-.5;
   double y=h(i,j),dx=(h(i+1,j)-h(i-1,j))/32,dz=(h(i,j+1)-h(i,j-1))/32;
   double contrast=rnd(i,j,N)*.13+noise(x,z,512)*.1+noise(x,z,128)*.09;
   double incline=hypot(dx,dz);
   double diffuse=sat((.52-.48*dx-.706*dz)/sqrt(dx*dx+1+dz*dz));
   double occ=0;
   double shade=1.;
   for(double d=1.;d<300;d=d*1.18+1){
      double obstacle=h(i+int(d*.56+.5),j+int(d*.83+.5))-y-d*16*.61;
      shade=min(shade,1-sc((obstacle/(d*16)+.048)/.092));
   }
   for(int k=2;k<=64;k*=2)occ+=sat((h(i-k,j)+h(i+k,j)+h(i,j-k)+h(i,j+k)-4*y)/(4*k*16))*.17;
   double light=shade*diffuse*(1.-occ);
   double face=(54+86*light)*(1+contrast-occ);
   double rock=sc((incline-.36+contrast+.00023*y)/.58);
   double snow=sc((y-1730+noise(x,z,32)*250-incline*520+130*contrast)/330);
   double rr=face*lerp(.51,.94,rock),gg=face*lerp(.81,.92,rock),bb=face*lerp(.65,.89,rock);
   if(y>=0){
    double coast=1-sc(y/30.);
    rr=lerp(rr,face*1.65,coast);gg=lerp(gg,face*1.47,coast);bb=lerp(bb,face*1.22,coast);
    rr=lerp(rr,85+175*light,snow);gg=lerp(gg,100+155*light,snow);bb=lerp(bb,121+131*light,snow);
    bb+=21*(1.-light);gg+=6*(1.-light);rr+=21*light;
   }else{
    double coast=sc(1.+y/360.),foam=sc(1+y/28),ripple=contrast*15+noise(x,z,32,5)*4;
    rr=12+coast*8+foam*142+ripple;gg=54+coast*86+foam*72+ripple;bb=80+coast*74+foam*59+ripple;
   }
   rgb[j][i][0]=col(rr);rgb[j][i][1]=col(gg);rgb[j][i][2]=col(bb);
 }
 f=fopen("/tmp/stratos-t.raw","wb");fwrite(rgb,1,sizeof(rgb),f);fclose(f);
}
