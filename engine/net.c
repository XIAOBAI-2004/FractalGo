// CPU inference for the four 5x5 course agents. FP32 throughout.
// A sample contains 25 adjacent positions, each with contiguous channels.
// For D the 25 positions in each local tile run across 25 different windows.
typedef float v4 __attribute__((ext_vector_type(4), aligned(4)));
static float weights[388000], input[25*13], output[27];
static float hidden[225*64], temp[225*64], full[25*64], features[25*256];
static float patches[9*25*13], empty[256];

float *weightPtr(void) { return weights; }
float *inputPtr(void) { return input; }
float *outputPtr(void) { return output; }

static inline float relu(float v) { return v > 0.f ? v : 0.f; }
static inline v4 positive(v4 v) {
#ifdef __wasm_simd128__
  return __builtin_wasm_pmax_f32x4(v, (v4){0,0,0,0});
#else
  return (v4){relu(v.x),relu(v.y),relu(v.z),relu(v.w)};
#endif
}
static inline int neighbor(int point, int offset, int side) {
  int r = point/side + offset/3 - 1;
  int c = point%side + offset%3 - 1;
  return (unsigned)r < side && (unsigned)c < side ? r*side+c : -1;
}

// Multiply five positions by eight output channels per inner loop. Empty
// kernel offsets outside the 3x3/5x5 field are skipped for the entire row.
static float *conv(float *w, const float *x, float *y, int in, int out,
                   int local, int residual, int kernels) {
  float *bias = w + kernels*in*out;
  for(int row=0; row<(local ? 45 : 5); ++row) {
    const float *ptrs[9][5];
    int used[9], count=0;
    for (int k=0; k<kernels; ++k) {
      int any=0;
      for(int p=0; p<5; ++p) {
        int i=row*5+p;
        int j=kernels==1 ? i : local ? neighbor(i/25,k,3)*25+i%25 : neighbor(i,k,5);
        ptrs[k][p] = j<0 ? empty : x+j*in;
        any |= j>=0;
      }
      if (any) used[count++]=k;
    }
    for(int oc=0; oc<out; oc+=8) {
      v4 b0=*(v4*)(bias+oc), b1=*(v4*)(bias+oc+4);
      v4 a0=b0,a1=b1,c0=b0,c1=b1,d0=b0,d1=b1,e0=b0,e1=b1,f0=b0,f1=b1;
      for(int t=0; t<count; ++t) {
        int k=used[t];
        const float **s=ptrs[k];
        const float *s0=s[0],*s1=s[1],*s2=s[2],*s3=s[3],*s4=s[4];
        v4 *u=(v4*)(w + (k*out+oc)*in);
        for(int ic=0; ic<in; ++ic) {
          v4 u0=u[ic*2], u1=u[ic*2+1];
          a0+=u0*s0[ic]; a1+=u1*s0[ic];
          c0+=u0*s1[ic]; c1+=u1*s1[ic];
          d0+=u0*s2[ic]; d1+=u1*s2[ic];
          e0+=u0*s3[ic]; e1+=u1*s3[ic];
          f0+=u0*s4[ic]; f1+=u1*s4[ic];
        }
      }
#define STORE(P,A,B) { v4 *z=(v4*)(y+(row*5+P)*out+oc); if(residual){ A+=z[0]; B+=z[1]; } z[0]=positive(A); z[1]=positive(B); }
      STORE(0,a0,a1)
      STORE(1,c0,c1)
      STORE(2,d0,d1)
      STORE(3,e0,e1)
      STORE(4,f0,f1)
#undef STORE
    }
  }
  return bias+out;
}

static float *iterate(float *w, int local, int shared) {
  w=conv(w,local?patches:input,hidden,13,64,local,0,9);
  float *block=w;
  for(int i=0;i<3;++i) {
    w=conv(shared?block:w,hidden,temp,64,64,local,0,9);
    w=conv(w,temp,hidden,64,64,local,1,9);
  }
  return w;
}
static float *head(float *w, float *z, int n) {
  float *bias=w+256*n;
  for(int o=0;o<n;++o) for(int i=0;i<25;++i) {
    float a=bias[o];
    for(int j=0;j<256;++j) a+=features[256*i+j]*w[256*o+j];
    z[o*25+i]=relu(a);
  }
  return bias+n;
}
static float *linear(float *w, float *x, float *y, int in, int out, int positiveOnly) {
  float *bias=w+in*out;
  for(int i=0;i<out;++i) {
    float a=bias[i];
    for(int j=0;j<in;++j) a+=w[i*in+j]*x[j];
    y[i]=positiveOnly ? relu(a) : a;
  }
  return bias+out;
}

// kind 0 = A/B, 1 = D, 2 = U. The caller applies tanh to the value logit.
int infer(int kind) {
  float *w=weights;
  if(kind==0) {
    w=conv(w,input,hidden,13,64,0,0,9);
    w=conv(w,hidden,temp,64,128,0,0,9);
    w=conv(w,temp,features,128,256,0,0,9);
  } else {
    w=iterate(weights,0,kind==1);
    if(kind==1) {
      for(int i=0;i<25*64;++i) full[i]=hidden[i];
      for(int k=0;k<9;++k) for(int i=0;i<25;++i) {
        int j=neighbor(i,k,5);
        for(int c=0;c<13;++c) patches[(k*25+i)*13+c]= j<0 ? 0.f : input[j*13+c];
      }
      iterate(weights,1,1);
      for(int i=0;i<25*64;++i) hidden[i]=(full[i]+hidden[4*25*64+i])*0.5f;
    }
    w=conv(w,hidden,features,64,256,0,0,1);
  }
  w=head(w,temp,8);
  w=linear(w,temp,output,200,26,0);
  w=head(w,temp,2);
  w=linear(w,temp,hidden,50,64,1);
  w=linear(w,hidden,output+26,64,1,0);
  return w-weights;
}
