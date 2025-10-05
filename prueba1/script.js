// --- VARIABLES GLOBALES Y CONFIGURACIÓN ---
// ¡Importante! Usando tu API Key real
const API_KEY = 'rU3urNdWFYsGvttdeDdk9gcuypD6ho9J260q7D'; 
let map = null;
let impactMarker = null;
let damageCircle = null;
let challengeTimer = null;
const CHALLENGE_DURATION = 15; // Segundos para el desafío bajo presión de tiempo

// --- INICIALIZACIÓN DEL MAPA Y LISTENERS ---

function inicializarMapa() {
    map = L.map('map').setView([-16.5, -68.15], 6); 
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors'
    }).addTo(map);

    // Permitir al usuario elegir el punto de impacto
    map.on('click', function(e) {
        document.getElementById('latitude').value = e.latlng.lat.toFixed(4);
        document.getElementById('longitude').value = e.latlng.lng.toFixed(4);
        // Solo recalcular si no estamos en un desafío activo (para no interrumpir el timer)
        if (challengeTimer === null) {
             calcularImpacto(); 
        }
    });
}

function inicializarListeners() {
    // Escuchadores para actualizar los valores mostrados al mover los sliders
    document.getElementById('diameter').addEventListener('input', function(e) {
        document.getElementById('diameterValue').textContent = e.target.value + ' m';
    });
    document.getElementById('velocity').addEventListener('input', function(e) {
        document.getElementById('velocityValue').textContent = e.target.value + ' km/s';
    });
    document.getElementById('angle').addEventListener('input', function(e) {
        document.getElementById('angleValue').textContent = e.target.value + '°';
    });

    // Escuchadores para la simulación manual (cambios en latitud, longitud o estrategia)
    document.getElementById('latitude').addEventListener('change', calcularImpacto);
    document.getElementById('longitude').addEventListener('change', calcularImpacto);
    document.getElementById('defenseStrategy').addEventListener('change', function() {
        // Solo recalcular si NO es un desafío (en desafío se calcula al final del tiempo)
        if (challengeTimer === null) {
            calcularImpacto();
        }
    });
}

// --- 1. LÓGICA DEL MODO DESAFÍO Y GAMIFICACIÓN ---

/**
 * Genera un escenario de impacto aleatorio y activa el temporizador.
 * (Cumple con Gamificación y Valores Random)
 */
function iniciarDesafio() {
    // 1. Resetear el estado y preparar la interfaz
    clearInterval(challengeTimer);
    document.getElementById('challengeStatus').style.display = 'block';
    // Forzar a ninguna defensa al inicio para que el usuario elija
    document.getElementById('defenseStrategy').value = '0'; 
    document.getElementById('resultados').innerHTML = '';
    
    // Desactivar el botón de simulación manual durante el desafío
    document.querySelector('.btn-secondary').disabled = true;

    // 2. Generar valores aleatorios para el asteroide (El 'Desafío')
    const randomDiameter = Math.floor(Math.random() * (900 - 100 + 1) + 100); // 100m a 900m
    const randomVelocity = Math.floor(Math.random() * (45 - 15 + 1) + 15);     // 15 km/s a 45 km/s
    const randomAngle = Math.floor(Math.random() * (70 - 30 + 1) + 30);       // 30° a 70°

    // Ubicaciones de alto riesgo predefinidas (para enfoque regional)
    const locations = [
        { lat: 35.6895, lon: 139.6917, name: "Tokio, Japón (Riesgo Urbano)" },
        { lat: 40.7128, lon: -74.0060, name: "Nueva York, EEUU (Riesgo Urbano)" },
        { lat: -34.6037, lon: -58.3816, name: "Buenos Aires, Argentina (Riesgo Urbano)" },
        { lat: 18.2085, lon: -66.3746, name: "Puerto Rico (Riesgo Costero/Sísmico)" },
        { lat: -33.8688, lon: 151.2093, name: "Sídney, Australia (Riesgo Urbano)" }
    ];
    const randomLocation = locations[Math.floor(Math.random() * locations.length)];

    // Actualizar los inputs y mostrar el escenario
    document.getElementById('diameter').value = randomDiameter;
    document.getElementById('diameterValue').textContent = randomDiameter + ' m';
    document.getElementById('velocity').value = randomVelocity;
    document.getElementById('velocityValue').textContent = randomVelocity + ' km/s';
    document.getElementById('angle').value = randomAngle;
    document.getElementById('angleValue').textContent = randomAngle + '°';
    document.getElementById('latitude').value = randomLocation.lat.toFixed(4);
    document.getElementById('longitude').value = randomLocation.lon.toFixed(4);
    
    // Enfocar el mapa en la nueva ubicación del impacto
    actualizarMapa(randomLocation.lat, randomLocation.lon, 0); 

    // 3. Iniciar el temporizador (Presión de Tiempo)
    let timeLeft = CHALLENGE_DURATION;
    document.getElementById('timerDisplay').textContent = timeLeft;

    challengeTimer = setInterval(() => {
        timeLeft--;
        document.getElementById('timerDisplay').textContent = timeLeft;

        if (timeLeft <= 0) {
            clearInterval(challengeTimer);
            document.getElementById('challengeStatus').innerHTML = '⏱️ ¡TIEMPO AGOTADO! Calculando el impacto...';
            // True indica que el cálculo viene del final del desafío
            calcularImpacto(true); 
        }
    }, 1000);

    // Informar al usuario
    document.getElementById('challengeStatus').classList.remove('alert-success');
    document.getElementById('challengeStatus').classList.add('alert-warning');
    document.getElementById('challengeStatus').innerHTML = `
        🚨 **¡ALERTA NEO!** Impacto previsto en **${randomLocation.name}**.<br>
        Tienes **${CHALLENGE_DURATION} segundos** para elegir tu estrategia.
    `;
}

/**
 * Asigna una calificación (S-A-B-F) basada en la reducción de riesgo lograda.
 * (Cumple con la Calificación Acorde)
 */
function calificarDefensa(originalMegatons, effectiveMegatons) {
    const reduction = 1 - (effectiveMegatons / originalMegatons); // 0.0 a 1.0 (0% a 100% de reducción)
    let grade = 'F'; 
    let alertClass = 'alert alert-grade-F';

    if (effectiveMegatons <= 0.1 || reduction >= 0.95) {
        // Impacto evitado o reducción del 95% o más
        grade = 'S'; 
        alertClass = 'alert alert-grade-S';
    } else if (reduction >= 0.80) {
        // Reducción del 80% o más (Excelente)
        grade = 'A'; 
        alertClass = 'alert alert-success';
    } else if (reduction >= 0.60) {
        // Reducción del 60% o más (Buena)
        grade = 'B'; 
        alertClass = 'alert alert-warning';
    } else if (reduction > 0.0) {
        // Cualquier reducción por encima de 0, pero menor al 60%
        grade = 'C'; 
        alertClass = 'alert alert-warning';
    }
    // Si la energía original es muy baja, se da S por manejo eficiente de recursos.
    if (originalMegatons < 1.0 && originalMegatons > 0) {
        grade = 'S';
        alertClass = 'alert alert-grade-S';
    }

    return { grade, alertClass };
}


// --- 2. FUNCIÓN PRINCIPAL DE CÁLCULO (Modificada para la defensa) ---

/**
 * Calcula el impacto, aplica la defensa y actualiza la interfaz.
 * @param {boolean} isChallenge - Indica si el cálculo es el resultado de un desafío.
 */
function calcularImpacto(isChallenge = false) {
    if (isChallenge && challengeTimer) {
        // Finalizar el desafío si se acabó el tiempo
        clearInterval(challengeTimer);
        challengeTimer = null;
        document.querySelector('.btn-secondary').disabled = false; // Reactivar el botón manual
    }

    const diameter = parseFloat(document.getElementById('diameter').value);
    const velocity = parseFloat(document.getElementById('velocity').value);
    const angle = parseFloat(document.getElementById('angle').value);
    const lat = parseFloat(document.getElementById('latitude').value);
    const lon = parseFloat(document.getElementById('longitude').value);
    
    // Obtener el valor de defensa del nuevo select
    const defense = parseFloat(document.getElementById('defenseStrategy').value); 

    // --- CÁLCULOS FÍSICOS ---
    const density = 3000; 
    const radius = diameter / 2;
    const volume = (4/3) * Math.PI * Math.pow(radius, 3);
    const mass = volume * density;
    const velocityMS = velocity * 1000;
    const energy = 0.5 * mass * Math.pow(velocityMS, 2); 
    const megatons = energy / (4.184e15); // Megatones originales

    // Aplicar Mitigación
    const effectiveMegatons = megatons * (1 - defense / 100);
    const effectiveEnergy = effectiveMegatons * (4.184e15);
    const angleFactor = Math.sin(angle * Math.PI / 180);
    // Destrucción y Magnitud
    const destructionRadius = Math.pow(effectiveMegatons, 0.33) * 5 * angleFactor; // Radio en km
    const magnitude = 0.67 * Math.log10(effectiveEnergy / 1e9) - 5.87;


    // --- ACTUALIZACIÓN DE INTERFAZ Y RESULTADOS ---

    // 1. Calificar la defensa (siempre se califica, pero solo se muestra la nota en desafío)
    const { grade, alertClass } = calificarDefensa(megatons, effectiveMegatons);
    let alertMessage = '';
    
    if (isChallenge) {
        // Mensaje específico para el modo desafío
        document.getElementById('challengeStatus').style.display = 'none'; // Limpiar el timer
        alertMessage = `
            ⭐ **DESAFÍO COMPLETADO**<br>
            Tu Calificación de Defensa fue: 
            <span style="font-size: 1.5em; font-weight: bold;">${grade}</span>
        `;
    } else {
        // Mensaje para el modo simulación manual (usa las alertas normales)
        alertMessage = (defense > 0) ? `✅ Simulación con ${defense}% de Reducción` : '🚨 Simulación sin Defensa Activa';
    }
    
    // Usar la clase de alerta de la calificación solo en modo desafío, sino usar la clase de alerta-warning/success
    const finalAlertClass = isChallenge ? alertClass : 'alert ' + (defense > 0 ? 'alert-success' : 'alert-warning');

    // 2. Construir el HTML de resultados
    const selectedStrategy = document.getElementById('defenseStrategy').options[document.getElementById('defenseStrategy').selectedIndex].text;
    const reductionPercentage = (100 * (1 - (effectiveMegatons/megatons))).toFixed(1);

    const resultadosHTML = `
        <div class="${finalAlertClass}">
            ${alertMessage}
        </div>
        <div class="results">
            <div class="result-item">
                <span class="result-label">Estrategia Elegida:</span>
                <span class="result-value">${selectedStrategy}</span>
            </div>
            <div class="result-item">
                <span class="result-label">Energía Original:</span>
                <span class="result-value">${megatons.toFixed(2)} Mt TNT</span>
            </div>
            <div class="result-item">
                <span class="result-label">Energía Efectiva (Post-Defensa):</span>
                <span class="result-value">${effectiveMegatons.toFixed(2)} Mt TNT</span>
            </div>
            <div class="result-item">
                <span class="result-label">Reducción Total Lograda:</span>
                <span class="result-value">${reductionPercentage}%</span>
            </div>
            <div class="result-item">
                <span class="result-label">Radio de Destrucción:</span>
                <span class="result-value">${destructionRadius.toFixed(2)} km</span>
            </div>
            <div class="result-item">
                <span class="result-label">Magnitud Sísmica (USGS):</span>
                <span class="result-value">${magnitude.toFixed(1)}</span>
            </div>
        </div>
    `;

    document.getElementById('resultados').innerHTML = resultadosHTML;

    // 3. Actualizar mapa y efectos
    actualizarMapa(lat, lon, destructionRadius);
    actualizarEfectos(effectiveMegatons, destructionRadius, magnitude, defense);
}

// --- FUNCIONES DE VISUALIZACIÓN Y DATOS NASA (Con API Key real) ---

function actualizarMapa(lat, lon, radius) {
    if (!map) return;
    if (impactMarker) map.removeLayer(impactMarker);
    if (damageCircle) map.removeLayer(damageCircle);

    impactMarker = L.marker([lat, lon]).addTo(map)
        .bindPopup('<b>Punto de Impacto</b><br>Lat: ' + lat.toFixed(2) + '<br>Lon: ' + lon.toFixed(2))
        .openPopup();

    const color = (radius < 50) ? '#ffc107' : '#ff6b35';
    const fillOpacity = (radius < 1) ? 0.1 : 0.3;

    damageCircle = L.circle([lat, lon], {
        color: color,
        fillColor: color,
        fillOpacity: fillOpacity,
        radius: radius * 1000 // Leaflet usa metros
    }).addTo(map);

    map.setView([lat, lon], 7);
}

function actualizarEfectos(megatons, radius, magnitude, defense) {
    let texto = '';

    if (defense === 100 || megatons < 0.01) {
        texto = '<strong style="color: #00ff88;">ÉXITO TOTAL:</strong> El impacto ha sido evitado o es insignificante. La humanidad está a salvo.';
    } else if (megatons > 500) {
        texto = '<strong style="color: #ff0000;">EVENTO DE EXTINCIÓN:</strong> Devastación global. Radio de destrucción de ' + radius.toFixed(0) + ' km. Colapso climático y tsunamis masivos. Terremoto Mag. ' + magnitude.toFixed(1) + '. (¡Debiste elegir una mejor defensa!)';
    } else if (megatons > 100) {
        texto = '<strong style="color: #ff6b35;">Catástrofe Regional:</strong> Destrucción total en un radio de ' + radius.toFixed(0) + ' km. Tsunamis regionales y Terremoto de Mag. ' + magnitude.toFixed(1) + '. Millones de víctimas potenciales.';
    } else if (megatons > 5) {
        texto = '<strong style="color: #ffc107;">Desastre Local Severo:</strong> Destrucción de ciudades enteras. Ondas sísmicas significativas. Tsunami costero peligroso. Magnitud ' + magnitude.toFixed(1) + '.';
    } else {
        texto = '<strong style="color: #88a8ff;">Evento Menor:</strong> Posible explosión aérea. Daños estructurales leves. Similar al meteorito de Chelyabinsk (2013).';
    }
    
    // Referencia a recursos del jurado
    texto += '<p class="subtitle" style="margin-top: 10px;">* La simulación de efectos sísmicos se basa en la correlación de energía con datos del USGS NEIC.</p>';

    document.getElementById('efectosTexto').innerHTML = texto;
}

// Carga de datos de NEO de la NASA
async function cargarDatosNASA() {
    const today = new Date().toISOString().split('T')[0];
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 7);
    const endDateStr = endDate.toISOString().split('T')[0];
    
    const url = `https://api.nasa.gov/neo/rest/v1/feed?start_date=${today}&end_date=${endDateStr}&api_key=${API_KEY}`;

    try {
        const response = await fetch(url);
        const data = await response.json();
        
        let allAsteroids = [];
        for (const date in data.near_earth_objects) {
            allAsteroids = allAsteroids.concat(data.near_earth_objects[date]);
        }
        
        allAsteroids.sort((a, b) => {
            return parseFloat(a.close_approach_data[0].miss_distance.kilometers) - parseFloat(b.close_approach_data[0].miss_distance.kilometers);
        });

        if (allAsteroids.length > 0) {
            let html = '';
            allAsteroids.slice(0, 5).forEach(asteroid => {
                const name = asteroid.name;
                const diameter = asteroid.estimated_diameter.meters.estimated_diameter_max.toFixed(0);
                const velocity = asteroid.close_approach_data[0].relative_velocity.kilometers_per_second;
                const distanceKM = parseFloat(asteroid.close_approach_data[0].miss_distance.kilometers);
                const distanceDL = (distanceKM / 384400).toFixed(2); // Distancia Lunar (DL)
                const hazardous = asteroid.is_potentially_hazardous_asteroid;

                html += `
                    <div class="asteroid-item">
                        <div class="asteroid-name">${name} ${hazardous ? '⚠️' : ''}</div>
                        <div class="asteroid-info">
                            📏 Diámetro: ~${diameter} m<br>
                            🚀 Velocidad: ${parseFloat(velocity).toFixed(2)} km/s<br>
                            📍 Distancia mínima: ${distanceDL} DL<br>
                            ${hazardous ? '<strong style="color: #ff6b35;">Potencialmente Peligroso (PHA)</strong>' : 'No peligroso'}
                        </div>
                    </div>
                `;
            });
            document.getElementById('nasaData').innerHTML = html;
        } else {
            document.getElementById('nasaData').innerHTML = '<p>No hay asteroides cercanos registrados en los próximos 7 días.</p>';
        }
    } catch (error) {
        console.error("Error al cargar datos de NASA:", error);
        document.getElementById('nasaData').innerHTML = `
            <div class="alert alert-warning">
                <strong>⚠️ Error al cargar datos de NASA</strong><br>
                Verifique la API Key y su conexión.
            </div>
        `;
    }
}


// --- 3. INICIALIZACIÓN GLOBAL ---
document.addEventListener('DOMContentLoaded', function() {
    inicializarMapa();
    inicializarListeners();
    cargarDatosNASA();
    calcularImpacto(); // Cálculo inicial
});