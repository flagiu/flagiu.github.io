"""
Currently works only for 1-dimensional maps
"""
import sys
import numpy as np
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap

class DiscreteMap:
    def __init__(self):
        return

    def set_params(self, params):
        self.params = params

    # Initial conditions, n cases with equally spaced initial positions
    def set_initial_condition(self,
        params,   # parameters
        y0,       # Initial condition (number or d-dimensional array)
        n,        # Number of replica in each dimension (integer)
        diff,     # Maximum deviation of initial conditions (% in each dimension)
    ):
        self.set_params(params)
        self.n = int(n)
        try:
            self.d = len(y0)
            y0 = np.array(y0)
        except TypeError: # if y0 is a single number
            y0 = np.array([y0])
            self.d = len(y0)
        factors = np.linspace(1 - diff/100, 1 + diff/100, n)
        initial_cond = (y0[:,None] * factors[None,:]).reshape(-1) # (d dimension X n replica)
        # arrays of the trajectory (t,y(t)) with t0=0
        self.ts = np.array([0]) # 1d array
        initial_f = self.f(self.ts[0], initial_cond)
        initial_J = self.J(self.ts[0], initial_cond)
        self.ys = initial_cond[:,None] # (d dimension X n replica, time)
        self.fs = initial_f[:,None]    # (d dimension X n replica, time)
        self.Js = initial_J[:,None]    # (d dimension X d dimension X n replica, time)
        return

    # Foo identity map
    """
     t : a number or a (times,) array
    yy : a (dimension X samples,) or (dimension X samples, times)
    Output:
    y_t+1 = f(t, y_t) , with same dimension of yy
    """
    def f(self, t, yy):
        return yy
    
    # its Jacobian
    def J(self, t, yy):
        if not hasattr(t,"len"):
            if self.d == 1 and self.n == 1:
                return 1
            else:
                return np.ones((self.d*self.d * self.n))
        else:
            if self.d == 1 and self.n == 1:
                return np.ones(1,len(t))
            else:
                return np.ones((self.d*self.d * self.n, len(t)))
               

    def get_initial_condition(self): # (dimension X samples,) each
        return self.ys[:,0], self.fs[:,0]

    def get_last_state(self): # (dimension X samples,) each
        return self.ys[:,-1], self.fs[:,-1]

    def get_trajectory(self): # (dimension X samples, time) each
        return self.ys, self.fs
    
    def get_trajectory_unfolded(self): #unfold (dimension, samples, time)
        return self.ys.reshape(self.d, self.n, len(self.ts)), self.fs.reshape(self.d, self.n, len(self.ts))

    def integrate(self, dt_eval, T):
        # dt_eval and T must be integer: this is a discrete-time system
        numt = int(T/dt_eval)
        t_eval = np.empty(numt)
        y_eval = np.empty((self.d*self.n,numt))
        f_eval = np.empty((self.d*self.n,numt))
        J_eval = np.empty((self.d*self.d*self.n,numt))
        # starting t, y, f(t,y(t))
        t = self.ts[-1]
        y, f = self.get_last_state()
        for i in range(T):
            # next t, y, f(t,y(t))
            t = t+1
            y = f
            f = self.f(t, y)
            if (i+1)%dt_eval == 0:
                t_eval[i] = t
                y_eval[:,i] = y
                f_eval[:,i] = f
                J_eval[:,i] = self.J(t,y)
        self.ts = np.concatenate([self.ts,t_eval])
        self.ys = np.concatenate([self.ys,y_eval], axis=-1)
        self.fs = np.concatenate([self.fs,f_eval], axis=-1)
        self.Js = np.concatenate([self.Js,J_eval], axis=-1)
        return

    def isolate_orbits_amongsamples(self, t_window, epsilon=0.01):
        # flatten the trajectory and take the last t_window points:
        #   (we treat all samples as independent points)
        stationary_data = self.ys[:,-t_window:].reshape(self.d, self.n, t_window).reshape(self.d, self.n * t_window)
        orbits = [stationary_data[:,-1]]
        def distance(y1,y2): # L2 distance between d-dimensional arrays
            return np.sqrt(np.sum((y1-y2)*(y1-y2), axis=0))
        # run all stationary data in reverse, starting from 2nd-to-last
        for y in stationary_data.T[:-1]: #(samples * t_window, dimension)
            recurred = False
            for y_ in orbits:
                if distance(y,y_)<epsilon:
                    recurred = True
                    break
            if not recurred:
                orbits.append(y)
        # output shape: (num_recurred_points, dimension)
        self.orbits = np.array(orbits)

    def compute_lyapunov_exponents(self, t_window):
        """
        lim_{t\to\infty} \frac{1}{t} \Sum_{i=0}^{t-1} ln|J(x_i)|
        """
        J = self.Js[:,-t_window:] #shape (d*d*n,times) ; take the last t_window point
        d = self.d
        if d==1:
            det = J
        else:
            J = J.reshape(d,d,self.n,-1)    #shape (d,d,n,times)
            J = np.transpose(J, (2,3,0,1))  #shape (n,times,d,d)
            det = np.linalg.det(J)          #det() acts on the last 2 dimensions (d,d) --> shape (n,times)
        # average over time axis (-1): output shape is (n samples,)
        self.lyexp = np.mean(np.log(np.abs(det)), axis=-1)
    
    def run(self, lam, x0, n, diff, dt_eval, T, t_window):
        self.set_initial_condition(lam, x0, n, diff)
        self.integrate(dt_eval, T)
        self.isolate_orbits_amongsamples(t_window)
        self.compute_lyapunov_exponents(t_window)

    def plot_1d_vs_time(self, ax, dim=0, plot_args=dict(marker='.',ls='-')):
        ys,fs = self.get_trajectory_unfolded() #unfold (dimension, samples, time)
        for k in range(self.n):
            col='C%d'%k
            ax.plot(self.ts, ys[dim,k,:], color=col, **plot_args)
    
    def plot_Cobweb(self, ax, dim=0, plot_args=dict(marker='.',ls='-')):
        ys,fs = self.get_trajectory_unfolded() #unfold (dimension, samples, time)
        for k in range(self.n):
            col='C%d'%k
            x = ys[dim,k,:]
            y = fs[dim,k,:]
            ax.axvline(x[0], ymax=y[0], color=col, **plot_args)
            x = np.insert(x, np.arange(1,len(x)+1, dtype=np.int32), y)
            y = np.repeat(y,2)
            ax.plot(x, y, color=col, **plot_args)

    def plot_2d_parametric(self, ax, dimX=0, dimY=1, plot_args=dict(marker='.',ls='-')):
        ys,fs = self.get_trajectory_unfolded() #unfold (dimension, samples, time)
        for k in range(self.n):
            col='C%d'%k
            ax.plot(ys[dimX,k,:], ys[dimY,k,:], color=col, **plot_args)

#####
class LogisticMap(DiscreteMap):
    def f(self, t, yy):
        """
        y_t+1 = f(t, y_t)
        yy = [x_1,...,x_d] (or a (d,n) array flattened to d x n)
        """
        return self.params * yy * (1-yy)
    
    def J(self, t, yy):
        """
        Jacobian df/dy
        """
        return self.params * (1 - 2*yy)

    def get_domain_boundary(self):
        return [0,1]

class GaussMap(DiscreteMap):
    def f(self, t, yy):
        """
        y_t+1 = f(t, y_t)
        yy = [x_1,...,x_d] (or a (d,n) array flattened to d x n)
        """
        alpha,beta = self.params
        return np.exp(-alpha*yy*yy) + beta*np.ones_like(yy)
    
    def J(self, t, yy):
        """
        Jacobian df/dy
        """
        alpha,beta = self.params
        return -2*alpha*yy*np.exp(-alpha*yy*yy)

    def get_domain_boundary(self):
        return [-1,2] #for beta in [-1,1]

##############################################

Nt=150
Nw=100
n=10  #nsamples
diff=1 #%
map_names = ["logisticMap","gaussMap"]
if len(sys.argv)<5 or len(sys.argv)>7:
    print("Usage: <map_name> <parameter min> <parameter max>"+
          f"<parameter resolution> [sequence length={Nt:d}] [stationary length={Nw:d}]")
    print("Possible 1-parameter map names are:",*map_names)
    sys.exit(1)
map_name=sys.argv[1]
param0=float(sys.argv[2])
param1=float(sys.argv[3])
Np=int(sys.argv[4])
if len(sys.argv)>5:
    Nt=int(sys.argv[5])
if len(sys.argv)>6:
    Nw=int(sys.argv[6])
print("Input:",map_name,param0,param1,Np,Nt,Nw)
assert (Nt>0 and Np>0 and param1>param0 and map_name in map_names)
outname=f"bifurcation_{map_name}_param{param0}_{param1}_Np{Np:d}_Nt{Nt:d}_Nw{Nw:d}"
param_l = np.linspace(param0,param1,Np, dtype=np.float32)
if map_name=="logisticMap":
    system = LogisticMap()
    paramLabel=r"$\lambda$"
    def run_args(param):
        return param,0.5,n,diff,1,Nt,Nw #params, x0, n, diff, dt_eval, T, t_window
    plotTitle=r"Logistic Map; $x_0=%.1f$"%run_args(666)[1]
elif map_name=="gaussMap":
    system = GaussMap()
    paramLabel=r"$\beta$"
    def run_args(param):
        return (4.90,param),0.0,n,diff,1,Nt,Nw #params, x0, n, diff
    plotTitle=r"Gauss Map; $\alpha=%.2f$; $x_0=%.1f$"%(run_args(666)[0][0],run_args(666)[1])

system.run(*run_args(param_l[0])) #a foo run
lyexp = np.empty((system.n, len(param_l)))
orbits = []
xorbits = []
for il,param in enumerate(param_l):
    print(f"\r[{(il+1)/len(param_l)*100:.1f}%]", end='', flush=(il%10==0))
    system.run(*run_args(param))
    lyexp[:,il] = system.lyexp.copy()
    orbits.append( system.orbits.copy() ) #num_orbits X dimension
    xorbits.append( param*np.ones(len(system.orbits)) )
print()
xorbits = np.concatenate(xorbits)
orbits = np.concatenate(orbits)

fig,axes = plt.subplots(2,1, sharex=True, figsize=(4,8), dpi=200)
axBif, axLyap = axes
axBif.set(ylabel=r"$x^*$", ylim=system.get_domain_boundary(), xlim=(param_l[0],param_l[-1]),
          title=plotTitle)
axLyap.set(xlabel=paramLabel, ylabel=r"$\Lambda$")
axLyap.axhline(0, color='k', ls='-')

# plot only the first dimension (x)
axBif.scatter(xorbits, orbits[:,0], s=1, marker='.', ec='none', fc='k')
for k in range(system.n):
    axLyap.scatter(param_l, lyexp[k], s=1, marker='.', ec='none', fc='C%d'%k)

fig.savefig(f"{outname}.png")
#plt.show()

fig,axes = plt.subplots(1,2, figsize=(8,4), dpi=200)
ax1d, axCobweb = axes
ax1d.set(xlabel=r"$t$", ylabel=r"$x_t$", ylim=system.get_domain_boundary())
axCobweb.set(xlabel=r"$x_{t}$",   xlim=system.get_domain_boundary(),
            ylabel=r"$x_{t+1}$", ylim=system.get_domain_boundary(), aspect="equal")
system.plot_1d_vs_time(ax1d)
if system.d==1:
    system.plot_Cobweb(axCobweb)
    # plot bisetrix
    x0,x1 = system.get_domain_boundary()
    axCobweb.plot([x0,x1],[x0,x1],'k-',zorder=-1)
    # plot f(x_t)
    xl = np.linspace(x0,x1,100)
    yl = system.f(0,xl)
    axCobweb.plot(xl, yl,'k-',zorder=-1)

plt.show()
