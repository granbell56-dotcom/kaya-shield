window.labCases.push(["dom","DOM observer scenario",()=>{const x=document.createElement("iframe");x.hidden=true;document.body.append(x);x.remove();return true}]);
