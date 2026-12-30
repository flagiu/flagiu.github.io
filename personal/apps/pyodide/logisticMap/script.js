async function main() {
    const form = document.getElementById("dataForm");
    const calculateButton = document.getElementById("calculateButton");
    const resetButton = document.getElementById("resetButton");
    const scanButton = document.getElementById("scanButton");
    const advancedButton = document.getElementById("advancedButton");
    const advancedSettings = document.getElementById("advancedSettings");

    requiredPythonPakgs = ["numpy", "scipy"];
    // input of simulation, as global variables
    var lam, n, x0, diff, T, nscan;
    // python code to be executed
    function getPythonRunCode() {
        return `system.run(${lam},${n},${x0},${diff},${T})`
    }
    // parse the input data (to feed them into Python)
    function parseInput() {
        lam = parseFloat(document.getElementById("lamInput").value,);
        n = parseFloat(document.getElementById("nInput").value,);
        x0 = parseFloat(document.getElementById("x0Input").value,);
        diff = parseFloat(document.getElementById("diffInput").value,);
        T = parseFloat(document.getElementById("TInput").value,);
        nscan = parseFloat(document.getElementById("nscanInput").value,);
    }

    //   useful global variables:
    var simulation_data, animationId;
    
    // create and update plots with Plotly
    function doPlot() {
        // simulation_data is e.data.data, where e is the output data converted to JavaScript from Python
        // it may be undefined on first call
        if(!simulation_data){
            return
        }
        const [t, x, xdot, orbits, lyexp] = simulation_data;
        const theme_colors = getThemeColors();
        const baseLayout = getPlotlyBaseLayout();
        
        var tracesTime = [];
        for(let k=0;k<x.length;k++) {
            tracesTime[k] = {
                x: t[0], y: x[k][0],
                mode: "lines+markers",
                marker: { size: 5},
                type: 'scatter',
                name: null,
                opacity: 0.5,
            }
        }
        const bisectrixTrace = {
            x: [0,1], y: [0,1],
            mode: 'line+marker',
            line: {color: theme_colors.text},
            marker: {size: 0},
            name: "bisectrix"
        };
        var xl = [];
        var yl = [];
        const N=100;
        for(let k=0;k<=N;k++){
            xl[k] = k/N;
            yl[k] = lam*xl[k]*(1-xl[k]);
        }
        const fTrace = {
            x: xl, y: yl,
            mode: 'line+marker',
            line: {color: theme_colors.text},
            marker: {size: 0},
            name: "$f(x)$"
        };
        var tracesCobweb = [bisectrixTrace,fTrace];
        for(let k=0;k<x.length;k++) {
            tracesCobweb[2+k] = {
                x: [x[k][0], xdot[k][0]],
                y: [xdot[k][0], x[k][0]],
                mode: "lines+markers",
                marker: { size: 3, color: theme_colors.colorway[k]},
                type: 'scatter',
                name: null,
                opacity: 0.5,
            }
        }

        let tracesBifurcation = [{
            x: new Float64Array(orbits.length).fill(lam),
            y: orbits,
            mode: "markers",
            marker: { size: 3, color: theme_colors.primary},
            type: 'scatter',
            name: null,
            opacity: 0.95,
        }];
        let tracesLyapunov = [{
            x: new Float64Array(n).fill(lam),
            y: lyexp,
            mode: "markers",
            marker: { size: 3, color: theme_colors.primary},
            type: 'scatter',
            name: null,
            opacity: 0.95,
        }];

        let layoutTime = {
            ...baseLayout,
            title: {text: 'Dynamics'},
            xaxis: { title: {text: 'time $t$'}, range: [0,x[0].length]},
            yaxis: { title: {text: '$x$'}, range: [0,1]},
        };
        let layoutCobweb = {
            ...baseLayout,
            title: {text: 'Cobweb plot'},
            xaxis: { title: {text: '$x_{t}$'}, range: [0,1]},
            yaxis: {
                title: {text: '$x_{t+1}$'}, range: [0,1],
                scaleanchor: "x", scaleratio: 1 // 1:1 ratio
            },
        };
        let layoutBifurcation = {
            ...baseLayout,
            title: {text: 'Bifurcation diagram'},
            xaxis: { title: {text: '$\\lambda$'}, range: [0,4]},
            yaxis: { title: {text: 'Stable orbits $x*$'}, range: [0,1]},
        };
        let layoutLyapunov = {
            ...baseLayout,
            title: {text: 'Lyapunov exponent for each sample'},
            xaxis: { title: {text: '$\\lambda$'}, range: [0,4]},
            yaxis: { title: {text: '$\\Lambda$'}, range: [-9,2]},
        };
        
        // create the plots
        try { // next executions
            Plotly.react("plotTime", tracesTime, layoutTime);
        } catch (error) { // first execution
            Plotly.newPlot("plotTime", tracesTime, layoutTime,
                { responsive: true },
            );
        }

        try { // next executions
            Plotly.react("plotCobweb", tracesCobweb, layoutCobweb);
        } catch (error) { // first execution
            Plotly.newPlot("plotCobweb", tracesCobweb, layoutCobweb,
                { responsive: true },
            );
        }

        try { // next executions
            Plotly.addTraces("plotBifurcation",tracesBifurcation[0]);
            Plotly.relayout("plotBifurcation", layoutBifurcation);
        } catch (error) { // first execution
            Plotly.newPlot("plotBifurcation", tracesBifurcation, layoutBifurcation,
                { responsive: true },
            );
        }

        try { // next executions
            Plotly.addTraces("plotLyapunov",tracesLyapunov[0]);
            Plotly.relayout("plotLyapunov", layoutLyapunov);
        } catch (error) { // first execution
            Plotly.newPlot("plotLyapunov", tracesLyapunov, layoutLyapunov,
                { responsive: true },
            );
        }
        
        // animate the 2d plot, where i is time index
        // 3d animation is NOT possible!
        let i = 0;
        function update() {
            i = (i+1)%x[0].length; // time loop
            
            /*
            Plotly.extendTraces("plot2d",
                {x: [[x[i]]], y: [[z[i]]]},
                [0],
                x.length*x[0].length
            );
            let newTraces = Array.from(x[i]).map(
                (xik, k) => ({
                    x: [xik],
                    y: [z[i][k]],
                }),
            );
            */
            //Plotly.relayout("plot2d", layout)
            
            var newTraces = [];
            for(let k=0;k<x.length;k++) {
                newTraces[k] = {
                    x: t.slice(0,i+1), //[x[k][i]],
                    y: x[k].slice(0,i+1), //[z[k][i]],
                };
            }
            Plotly.animate("plotTime",
                { data: newTraces },
                {
                    transition: { duration: 0 },
                    frame: {
                        duration: 0,
                        redraw: false,
                    },
                },
            );

            var newTraces = [bisectrixTrace,fTrace];
            for(let k=0;k<x.length;k++) { // for all replicas
                var xCoweb = [x[k][0]];
                var yCoweb = [0];
                for(let j=0;j<=i;j++){
                    xCoweb[1+2*j+0] = x[k][j];
                    xCoweb[1+2*j+1] = xdot[k][j];
                    yCoweb[1+2*j+0] = xdot[k][j];
                    yCoweb[1+2*j+1] = xdot[k][j];
                }
                newTraces[2+k] = {x: xCoweb, y: yCoweb};
            }
            Plotly.animate("plotCobweb",
                { data: newTraces },
                {
                    transition: { duration: 0 },
                    frame: {
                        duration: 0,
                        redraw: false,
                    },
                },
            );

            animationId = requestAnimationFrame(update);
        }

        if (animationId) {
            cancelAnimationFrame(animationId);
        }
        animationId = requestAnimationFrame(update);
    }

    /*************************************************
    // You probaby do NOT need to change beyond this!
    **************************************************/

    // Store the initial value as the default value, for each range
    document.querySelectorAll('.range').forEach(function (slider) {
        slider.default_value = slider.value;
        slider.style.setProperty('--default-value', slider.default_value);
    });
    // ... and for each number
    document.querySelectorAll('.number-input').forEach(function (el) {
        el.default_value = el.value;
        el.style.setProperty('--default-value', el.default_value);
    });

    // Range: keeps the filled part of the track under the thumb and shows the value
    document.querySelectorAll('.range').forEach(function (slider) {
        var output = slider.parentNode.querySelector('output');
        function update() {
            slider.style.setProperty('--range-progress', (slider.value - slider.min) / (slider.max - slider.min));
            if (output) output.textContent = slider.value;
        }
        slider.addEventListener('input', update);
        slider.addEventListener('change', () => { calculateButton.click(); });
        update();
    });

    // Reset form to default values
    resetButton.addEventListener("click", () => {
        document.querySelectorAll('.range').forEach(function (slider) {
            slider.value = slider.default_value;
        });
        document.querySelectorAll('.number-input').forEach(function (el) {
            el.value = el.default_value;
        });
        // Reload the page
        window.location.reload();
    });

    advancedButton.addEventListener("click", () => {
        console.log('AAAA');
        if(advancedSettings.classList.contains('hide')){
            advancedSettings.classList.remove('hide');
            console.log('removing HIDE');
        } else {
            advancedSettings.classList.add('hide');
            console.log('adding HIDE');
        }
    });

    // Scan all possible values of the main parameter
    scanButton.addEventListener("click", async () => {
        slider = document.getElementById("lamInput");
        const xmin = +(slider.min); // convert to float with +(str), for safety!
        const dx = (+(slider.max) - xmin)/+(nscan);
        for(let iscan=0;iscan<=nscan;iscan++) {
            slider.value = xmin + iscan*dx;
            //console.log(iscan,slider.min,slider.max,dx,slider.value);
            slider.dispatchEvent(new Event('input', { bubbles: true }));
            calculateButton.click();
            await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
        }
    });

    // get the CSS colors
    function getThemeColors() {
        const styles = getComputedStyle(document.documentElement);
        const get = name => styles.getPropertyValue(name).trim();
        const cway = [];
        var i=0, success=false, foo;
        do{
            foo = get('--chart-c'+i);
            success = (foo!='')
            if(success){
                cway.push(foo);
                i+=1;
            }
        }while(success && i<100);
        return {
            bg: get('--chart-bg'),
            text: get('--chart-text'),
            grid: get('--chart-grid'),
            primary: get('--chart-primary'),
            secondary: get('--chart-secondary'),
            colorway: cway,
        };
    }
    function getPlotlyBaseLayout() {
        const c = getThemeColors();
        return {
            paper_bgcolor: c.bg,
            plot_bgcolor: c.bg,
            font: { color: c.text },
            xaxis: { color: c.text, gridcolor: c.grid, linecolor: c.grid, zerolinecolor: c.grid },
            yaxis: { color: c.text, gridcolor: c.grid, linecolor: c.grid, zerolinecolor: c.grid },
            colorway : c.colorway,
            //width: 480,
            showlegend: false,
            margin: { l: 50, r: 25, b: 50, t: 50 } //margin: { l: 0, r: 0, b: 0, t: 0 }
        }
    }

    try {
        // Initialize worker
        calculateButton.disabled = true;
        document.getElementById("loaderSpinner").style.visibility = 'visible';
        document.getElementById("loaderText").textContent = "Loading Python... ";

        const response = await fetch("script.py");
        const initCode = await response.text();

        let worker = new Worker("../pyodide_background_worker.js");

        // load python packages
        await new Promise((resolve, reject) => {
            worker.onmessage = (e) => {
                if (e.data.type === "ready") {
                    calculateButton.disabled = false;
                    resolve();
                }
                else if (e.data.type === "error") reject(e.data.error);
            };

            worker.postMessage({
                type: "init",
                initCode: initCode,
                packages: requiredPythonPakgs,
            });
        });
        
        form.addEventListener("submit", async (e) => {
            // disable the submit button
            calculateButton.disabled = true;
            e.preventDefault(); // ?
            
            parseInput();

            return new Promise((resolve, reject) => {
                worker.onmessage = function (e) {
                    // when you receive a message from the pyodide worker:
                    // enable the submit button
                    calculateButton.disabled = false;
                    // if the calculation was successful, plot the results:
                    if (e.data.type === "result") {
                        // not loading anymore: make the loader button invisible
                        document.getElementById("loaderSpinner")
                            .style.visibility = 'hidden';
                        document.getElementById("loaderText")
                            .textContent = "Simulation completed";
                        // store the data as a global variable (within this script)
                        simulation_data = e.data.data;
                        // plot and resolve
                        doPlot();
                        resolve();
                    } else if (e.data.type === "error") {
                        document.getElementById("loaderSpinner")
                            .style.visibility = 'hidden';
                        document
                            .getElementById("loaderText")
                            .textContent = "Error";
                        reject(new Error(e.data.error));
                    }
                };

                // while calculating, make the "loader" button
                // visible with the message "Calculating..."
                
                document.getElementById("loaderSpinner")
                    .style.visibility = 'visible';
                document.getElementById("loaderText")
                    .textContent = "Calculating... ";
                // calculation message
                worker.postMessage({
                    type: "calculate",
                    code: getPythonRunCode(),
                });
            });
        });

        // Initial calculation
        await form.requestSubmit();
    } catch (error) {
        console.error(error);
        document.getElementById("loaderSpinner")
            .style.visibility = 'hidden';
        document.getElementById("loaderText")
            .textContent = "Error";
        calculateButton.disabled = false;
    }

    // re-do the plots whenever the color theme is changed
    const observer = new MutationObserver(doPlot);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

main();