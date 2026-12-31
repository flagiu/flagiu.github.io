async function main() {
    const form = document.getElementById("dataForm");
    const calculateButton = document.getElementById("calculateButton");
    const resetButton = document.getElementById("resetButton");
    const advancedButton = document.getElementById("advancedButton");
    const advancedSettings = document.getElementById("advancedSettings");

    requiredPythonPakgs = ["numpy"];
    // input of simulation, as global variables
    var seed, nTarget;
    // python code to be executed
    function getPythonRunCode() {
        return `system.run(${seed},${nTarget})`
    }
    // parse the input data (to feed them into Python)
    function parseInput() {
        seed = parseFloat(document.getElementById("seedInput").value,);
        nTarget = parseFloat(document.getElementById("nInput").value,);
    }

    //   useful global variables:
    var simulation_data;
    
    // create and update plots with Plotly
    function doPlot() {
        // simulation_data is e.data.data, where e is the output data converted to JavaScript from Python
        // it may be undefined on first call
        if(!simulation_data){
            return
        }
        const [n, dual] = simulation_data;
        const theme_colors = getThemeColors();
        const baseLayout = getPlotlyBaseLayout();
        
        // Idea: plot each square as part of a heatmap
        // 'dual' must contain only the ACTIVE dual cells!!!!
        var tracesTiles = [];
        let cR = 0; //"red"; // right, left, top, bottom colors
        let cT = 1; //"blue";
        let cL = 2; //"green";
        let cB = 3; //"yellow";
        var xTile = [];
        var yTile= [];
        var zTile = [];
        var kk=0;
        for(let k=0;k<dual.length;k++) {
            x = dual[k][0];
            y = dual[k][1];
            edge = dual[k][2];
            if(edge==6){continue;} // no tiles
            else if(edge<4) {
                if(edge==0){ // right tile
                    xTile[kk] = x+1/2;
                    yTile[kk] = y+1/2;
                    zTile[kk] = cR;
                    kk++;
                    xTile[kk] = x+1/2;
                    yTile[kk] = y-1/2;
                    zTile[kk] = cR;
                    kk++;
                } else if(edge==1){ // top tile
                    xTile[kk] = x-1/2;
                    yTile[kk] = y+1/2;
                    zTile[kk] = cT;
                    kk++;
                    xTile[kk] = x+1/2;
                    yTile[kk] = y+1/2;
                    zTile[kk] = cT;
                    kk++;
                } else if(edge==2){ // left tile
                    xTile[kk] = x-1/2;
                    yTile[kk] = y+1/2;
                    zTile[kk] = cL;
                    kk++;
                    xTile[kk] = x-1/2;
                    yTile[kk] = y-1/2;
                    zTile[kk] = cL;
                    kk++;
                } else if(edge==3){ // bottom tile
                    xTile[kk] = x-1/2;
                    yTile[kk] = y-1/2;
                    zTile[kk] = cB;
                    kk++;
                    xTile[kk] = x+1/2;
                    yTile[kk] = y-1/2;
                    zTile[kk] = cB;
                    kk++;
                }
            } else if(edge==4){ // right+left tile
                xTile[kk] = x+1/2;
                yTile[kk] = y+1/2;
                zTile[kk] = cR;
                kk++;
                xTile[kk] = x+1/2;
                yTile[kk] = y-1/2;
                zTile[kk] = cR;
                kk++;
                xTile[kk] = x-1/2;
                yTile[kk] = y+1/2;
                zTile[kk] = cL;
                kk++;
                xTile[kk] = x-1/2;
                yTile[kk] = y-1/2;
                zTile[kk] = cL;
                kk++;
            } else if(edge==5){ // top+bottom tiles
                xTile[kk] = x-1/2;
                yTile[kk] = y+1/2;
                zTile[kk] = cT;
                kk++;
                xTile[kk] = x+1/2;
                yTile[kk] = y+1/2;
                zTile[kk] = cT;
                kk++;
                xTile[kk] = x-1/2;
                yTile[kk] = y-1/2;
                zTile[kk] = cB;
                kk++;
                xTile[kk] = x+1/2;
                yTile[kk] = y-1/2;
                zTile[kk] = cB;
                kk++;
            }
        }
        tracesTiles = [{
            z: zTile, x: xTile, y: yTile,
            type: 'heatmap',
            colorscale: 'Rainbow',
            zmin: cR, zmax: cB,
            colorbar: {dtick: 1}
        }];
        
        var tracesNOP = [];
        var kk=0, lx, ly, x,y,edge;
        for(let k=0;k<dual.length;k++) {
            x = dual[k][0];
            y = dual[k][1];
            edge = dual[k][2];
            if(edge==6){continue;} // no tiles
            else if(edge==1){continue;} // top tile (empty)
            else if(edge==4){ // right+left tiles
                tracesNOP[kk++] = {
                    x: [x, x+1],
                    y: [y+1/2, y-1/2],
                    mode: 'lines',
                    line: {color: theme_colors.primary},
                    name: null,
                };
                tracesNOP[kk++] = {
                    x: [x-1, x],
                    y: [y-1/2, y+1/2],
                    mode: 'lines',
                    line: {color: theme_colors.primary},
                    name: null,
                };
            } else {
                if(edge==0){ // right tile
                    lx = [x, x+1];
                    ly = [y+1/2, y-1/2];
                } else if(edge==2){ // left tile
                    lx = [x-1, x];
                    ly = [y-1/2, y+1/2];
                } else if(edge==3 || edge==5){ // bottom tile
                    lx = [x-1, x+1];
                    ly = [y-1/2, y-1/2];
                }
                tracesNOP[kk++] = {
                    x: lx, y: ly,
                    mode: 'lines',
                    line: {color: theme_colors.primary},
                    name: null,
                };
            }
        }

        let layoutTiles = {
            ...baseLayout,
            title: {text: `n=${n} AD tiling`},
            xaxis: {range: [-n,n+1],
                showgrid: false, visible: false,
                scaleanchor: "y", scaleratio: 1 // 1:1 ratio
            },
            yaxis: {range: [-n,n+1],
                showgrid: false, visible: false
            },
        };
        let layoutNOP = {
            ...baseLayout,
            title: {text: 'Equivalent Non-Overlapping Paths'},
            xaxis: {range: [-n,n+1],
                showgrid: false, visible: false,
                scaleanchor: "y", scaleratio: 1 // 1:1 ratio
            },
            yaxis: {range: [-n,n+1],
                showgrid: false, visible: false
            },
        };
        
        // create/update the plots
        try { // next executions
            Plotly.react("plotTiles", tracesTiles, layoutTiles);
        } catch (error) { // first execution
            Plotly.newPlot("plotTiles", tracesTiles, layoutTiles, { responsive: true });
        }

        try { // next executions
            Plotly.react("plotPaths", tracesNOP, layoutNOP);
        } catch (error) { // first execution
            Plotly.newPlot("plotPaths", tracesNOP, layoutNOP, { responsive: true });
        }

        // increase the target n !!!!!!!!
        document.getElementById("nInput").value = nTarget + 1;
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

    // Reset form to default values. THIS IS SPECIAL FOR AZTEC SIMULATION ONLY
    resetButton.addEventListener("click", () => {
        let el = document.getElementById("nInput");
        el.value = el.default_value;
        // Reload the page
        window.location.reload();
    });

    advancedButton.addEventListener("click", () => {
        if(advancedSettings.classList.contains('hide')){
            advancedSettings.classList.remove('hide');
        } else {
            advancedSettings.classList.add('hide');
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