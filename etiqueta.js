$(document).ready(function () {
    if (typeof JsBarcode === 'undefined') {
        console.error("Falta JsBarcode.");
        return;
    }

    const plantilla = document.querySelector('#plantilla-etiqueta');
    if (!plantilla) {
        console.error("No se encontró la plantilla #plantilla-etiqueta.");
        return;
    }

    const contenedor = document.querySelector('.container');
    contenedor.innerHTML = '';

    const formato = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' });
    const filas = parseInt(sessionStorage["numeroFilas"] || 0, 10);

    for (let i = 1; i < filas; i++) {
        const fila = sessionStorage[i];
        if (!fila || fila.length < 3) continue;

        let art;
        try { art = JSON.parse(fila); } catch { continue; }

        const codigo = art.cod || "";
        const desc = art.desc || "";
        const plan = art.plan || "";
        const total = Number(art.total || 0);
        const precioContadoNum = Number(art.precio || 0);
        const conGarantia = art.cr > 0;

        const artBD = localStorage[codigo] ? JSON.parse(localStorage[codigo]) : {};
        const cuotas = localStorage[plan] ? JSON.parse(localStorage[plan]) : {};

        let producto = artBD.producto || "";
        let marca = artBD.marca || "";
        const ean = artBD.ean || codigo;
        const suc = artBD.suc || "";

        // Si la marca está vacía, usar la descripción como fallback
        if (!marca || marca.trim() === "") {
            marca = desc || "";
        }


        const etiqueta = plantilla.content.cloneNode(true);
        const box = etiqueta.querySelector('.box');

        // --- Encabezado ---
        box.querySelector('.titulos h5').textContent = producto;
        box.querySelector('.titulos h1').textContent = marca;
        box.querySelector('.descripcion').textContent = desc;
        box.querySelector('.fechaHora').textContent = new Date().toLocaleDateString();
        box.querySelector('.suc').textContent = "1502";

         // --- Código de barras ---
        const svg = box.querySelector('svg');
        if (svg) {
            try {
                JsBarcode(svg, ean || "000000000000", {
                    format: "ean13",
                    lineColor: "#000",
                    width: 0.8,
                    height: 29,
                    displayValue: true,
                    margin: 0
                });
            } catch (err) {
                console.warn("Error generando barcode para", ean, err);
            }
        }
        const spanEan = box.querySelector('.part12 span');
        if (spanEan) spanEan.textContent = codigo;


        // --- Precios principales ---
        box.querySelector('.part5 .precio').textContent = formato.format(precioContadoNum);
        box.querySelector('.precioSinImpuestos').textContent = formato.format(precioContadoNum / 1.21);
        box.querySelector('.leyendaGarantia').textContent = "FINANCIACIÓN"; // 👈 siempre esta leyenda

        // --- Mostrar u ocultar columna de "CON CONTRATO" ---
        const columnasConContrato = box.querySelectorAll('.conContrato');
        columnasConContrato.forEach(col => {
            col.style.display = conGarantia ? "" : "none";
        });

        // --- Detalles (part3 y part3b) ---
        const detalles = [
            artBD.detalle1, artBD.detalle2, artBD.detalle3,
            artBD.detalle4, artBD.detalle5, artBD.detalle6
        ];
        const detalleElems = box.querySelectorAll('.part3 .detalle, .part3b .detalle');
        detalleElems.forEach((elem, idx) => {
            const texto = detalles[idx] || "";
            elem.querySelectorAll('div').forEach(div => {
                if (div.innerText.includes("Marcador")) div.innerText = texto;
            });
        });

        // --- Rellenar las secciones de financiación (part7, part8, part9) ---
        [7, 8, 9].forEach((parte, idx) => {
            const parteSel = box.querySelector('.part' + parte);
            if (!parteSel) return;

            const cant = cuotas['cuotas' + (idx + 1)];
            const interes = Number(cuotas['interes' + (idx + 1)] || 0);
            const tarjeta = cuotas['tarjeta' + (idx + 1)];
            const color = cuotas['colorTarjeta' + (idx + 1)] || '';

            const tna = Number(cuotas['tna' + (idx + 1)] || 0);
            const tea = Number(cuotas['tea' + (idx + 1)] || 0);
            const cft = Number(cuotas['cft' + (idx + 1)] || 0);

            if (!tarjeta || !cant) {
                parteSel.style.display = 'none';
                return;
            }

            
            parteSel.querySelector('.logoTarjeta img').src = 'iconos/' + tarjeta + '.png';
            parteSel.querySelector('.cantidadCuotas').textContent = cant + " CUOTAS";

            // --- Columna SIN CONTRATO (usa precioContadoNum) ---
            const sinContrato = parteSel.querySelector('.sinContrato');
            if (sinContrato) {
                const pftSin = precioContadoNum + (precioContadoNum * interes / 100);
                const cuotaSin = pftSin / cant;

                sinContrato.querySelector('.precioContado').textContent = formato.format(precioContadoNum);
                sinContrato.querySelector('.pft').textContent = "P.F.T.: " + formato.format(pftSin);
                sinContrato.querySelector('.cantidadCuotas').textContent = cant + " CUOTAS";
                sinContrato.querySelector('.precioCuota').textContent = formato.format(cuotaSin);
            }

            // --- Columna CON CONTRATO (usa total) ---
            const conContrato = parteSel.querySelector('.conContrato');
            if (conContrato) {
                const pftCon = total + (total * interes / 100);
                const cuotaCon = pftCon / cant;

                conContrato.querySelector('.precioContado').textContent = formato.format(total);
                conContrato.querySelector('.pft').textContent = "P.F.T.: " + formato.format(pftCon);
                conContrato.querySelector('.cantidadCuotas').textContent = cant + " CUOTAS";
                conContrato.querySelector('.precioCuota').textContent = formato.format(cuotaCon);
            }


            const info = parteSel.querySelector('.infoFinanciera');
            if (info && info.children.length >= 3) {
                info.children[0].textContent = "TNA: " + tna.toFixed(2) + "%";
                info.children[1].textContent = "TEA: " + tea.toFixed(2) + "%";
                info.children[2].textContent = "CFT: " + cft.toFixed(2) + "%";
            }

            // 👇 Mostrar/ocultar también dentro de las partes individuales
            /*const conContrato = parteSel.querySelector('.conContrato');
            if (conContrato) conContrato.style.display = conGarantia ? "flex" : "none";*/
        });

        contenedor.appendChild(etiqueta);
    }

    setTimeout(() => window.print(), 400);
    window.addEventListener("afterprint", () => window.close());
});
