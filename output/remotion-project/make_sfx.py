import numpy as np, wave, sys
SR=48000; out=sys.argv[1]
def save(name,x):
    x=np.clip(x/ (np.max(np.abs(x))+1e-9)*0.9,-1,1)
    w=wave.open(f"{out}/{name}.wav","w"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((x*32767).astype(np.int16).tobytes()); w.close()
t=lambda d: np.arange(int(SR*d))/SR
rng=np.random.default_rng(1)
# pop: quick upward blip
tt=t(0.09); f=500+1400*tt/0.09; ph=2*np.pi*np.cumsum(f)/SR
save("pop", np.sin(ph)*np.exp(-tt*45))
# tick
tt=t(0.035); save("tick", np.sin(2*np.pi*2400*tt)*np.exp(-tt*160))
# whoosh: noise through sweeping one-pole lowpass, bell envelope
def whoosh(d, up=True):
    n=rng.standard_normal(int(SR*d)); y=np.zeros_like(n); s=0.0
    for i in range(len(n)):
        p=i/len(n); fc=(300+5000*p) if up else (5300-5000*p)
        a=1-np.exp(-2*np.pi*fc/SR); s+=a*(n[i]-s); y[i]=s
    env=np.sin(np.pi*np.linspace(0,1,len(n)))**2
    return y*env
save("whoosh", whoosh(0.5)); save("swish", whoosh(0.3, up=False))
# stamp: low thump + noise burst
tt=t(0.35); thump=np.sin(2*np.pi*(70+60*np.exp(-tt*30))*tt)*np.exp(-tt*14)
burst=rng.standard_normal(len(tt))*np.exp(-tt*60)*0.5
save("stamp", thump+burst)
# ding: bell
tt=t(1.0); save("ding", (np.sin(2*np.pi*1320*tt)+0.5*np.sin(2*np.pi*1980*tt)+0.25*np.sin(2*np.pi*2640*tt))*np.exp(-tt*4))
