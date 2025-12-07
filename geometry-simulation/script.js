const canvas = document.getElementById('geometryCanvas');
const ctx = canvas.getContext('2d');
const sideInput = document.getElementById('sideInput');
const customSidesInput = document.getElementById('customSidesInput');
const drawBtn = document.getElementById('drawBtn');
const randomizeBtn = document.getElementById('randomizeBtn');
const classificationResult = document.getElementById('classificationResult');
const shapeDescription = document.getElementById('shapeDescription');
const angleDetails = document.getElementById('angleDetails');
const errorMessage = document.getElementById('errorMessage');
const perimeterValue = document.getElementById('perimeterValue');
const areaValue = document.getElementById('areaValue');
const regularInputGroup = document.getElementById('regularInputGroup');
const customInputGroup = document.getElementById('customInputGroup');
const modeInputs = document.getElementsByName('mode');

let currentVertices = [];
let currentSides = 3;
let isCircle = false;
let inputMode = 'regular'; // 'regular' or 'custom'

const shapeDefinitions = {
    "Circle": "A set of all points in a plane that are at a given distance from a given point, the center.",
    "Equilateral Triangle": "A triangle with all three sides of equal length. All internal angles are 60°.",
    "Isosceles Triangle": "A triangle with at least two sides of equal length. The angles opposite the equal sides are also equal.",
    "Scalene Triangle": "A triangle with all sides of different lengths. All internal angles are also different.",
    "Right Triangle": "A triangle with one 90° angle.",
    "Obtuse Triangle": "A triangle with one angle greater than 90°.",
    "Acute Triangle": "A triangle where all three angles are less than 90°.",
    "Square": "A regular quadrilateral with 4 equal sides and 4 right angles (90°).",
    "Rectangle": "A quadrilateral with 4 right angles. Opposite sides are equal in length.",
    "Rhombus": "A quadrilateral with 4 equal sides. Opposite angles are equal.",
    "Quadrilateral": "A polygon with 4 sides and 4 vertices.",
    "Regular Polygon": "A polygon that is equiangular (all angles are equal) and equilateral (all sides have the same length).",
    "Irregular Polygon": "A polygon that does not have all sides equal and all angles equal."
};

// Mode Toggle
modeInputs.forEach(input => {
    input.addEventListener('change', (e) => {
        inputMode = e.target.value;
        if (inputMode === 'regular') {
            regularInputGroup.classList.remove('hidden');
            customInputGroup.classList.add('hidden');
            randomizeBtn.disabled = false;
        } else {
            regularInputGroup.classList.add('hidden');
            customInputGroup.classList.remove('hidden');
            randomizeBtn.disabled = true; // Randomize doesn't make sense for fixed sides yet (or is complex)
        }
    });
});

// Resize canvas to fit container
function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
    if (currentVertices.length > 0 || isCircle) {
        draw();
    }
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

drawBtn.addEventListener('click', () => {
    errorMessage.classList.add('hidden');
    classificationResult.innerHTML = '<p class="placeholder-text">Draw a shape to see details</p>';
    shapeDescription.textContent = '';
    angleDetails.innerHTML = '';
    perimeterValue.textContent = '-';
    areaValue.textContent = '-';

    if (inputMode === 'regular') {
        handleRegularDraw();
    } else {
        handleCustomDraw();
    }
});

function handleRegularDraw() {
    const val = parseInt(sideInput.value);
    if (isNaN(val) || val < 0) return;

    currentSides = val;
    if (val === 0 || val === 1) {
        isCircle = true;
        currentVertices = [];
    } else {
        isCircle = false;
        currentVertices = generateRegularPolygon(val);
    }
    draw();
    classify();
    calculateMetrics();
}

function handleCustomDraw() {
    const inputStr = customSidesInput.value;
    const sides = inputStr.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n) && n > 0);

    if (sides.length < 3) {
        showError("Please enter at least 3 side lengths.");
        return;
    }

    // Validate Polygon Inequality
    const maxSide = Math.max(...sides);
    const sumSides = sides.reduce((a, b) => a + b, 0);
    if (maxSide >= sumSides - maxSide) {
        showError("Impossible shape: The longest side is too long to close the polygon.");
        return;
    }

    isCircle = false;
    currentSides = sides.length;

    try {
        if (sides.length === 3) {
            currentVertices = constructTriangle(sides);
        } else {
            currentVertices = constructCyclicPolygon(sides);
        }

        // Center and Scale
        centerAndScaleVertices(currentVertices);

        draw();
        classify();
        calculateMetrics(sides);
    } catch (e) {
        showError("Could not construct shape: " + e.message);
    }
}

function showError(msg) {
    errorMessage.textContent = msg;
    errorMessage.classList.remove('hidden');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

randomizeBtn.addEventListener('click', () => {
    if (isCircle || inputMode === 'custom') return;
    // Jitter the vertices
    currentVertices = currentVertices.map(v => ({
        x: v.x + (Math.random() - 0.5) * 100,
        y: v.y + (Math.random() - 0.5) * 100
    }));
    draw();
    classify();
    calculateMetrics();
});

function generateRegularPolygon(n) {
    const vertices = [];
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(canvas.width, canvas.height) / 3;

    for (let i = 0; i < n; i++) {
        const angle = (i * 2 * Math.PI / n) - Math.PI / 2; // Start at top
        vertices.push({
            x: centerX + radius * Math.cos(angle),
            y: centerY + radius * Math.sin(angle)
        });
    }
    return vertices;
}

// Construction Logic for Custom Sides

function constructTriangle(sides) {
    const [a, b, c] = sides;
    const s1 = sides[0];
    const s2 = sides[1];
    const s3 = sides[2];

    const v0 = { x: 0, y: 0 };
    const v1 = { x: s1, y: 0 };

    const x = (s1 * s1 + s3 * s3 - s2 * s2) / (2 * s1);
    const y = Math.sqrt(Math.max(0, s3 * s3 - x * x));

    const v2 = { x: x, y: y };
    return [v0, v1, v2];
}

function constructCyclicPolygon(sides) {
    const maxSide = Math.max(...sides);
    let low = maxSide / 2;
    let high = sides.reduce((a, b) => a + b, 0);
    let R = low;

    for (let i = 0; i < 50; i++) {
        R = (low + high) / 2;
        let angleSum = 0;
        for (let s of sides) {
            const val = s / (2 * R);
            if (val >= 1) { angleSum = Infinity; break; } // R too small
            angleSum += 2 * Math.asin(val);
        }

        if (angleSum > 2 * Math.PI) {
            low = R; // Need larger R to reduce angles
        } else {
            high = R;
        }
    }

    const vertices = [];
    let currentAngle = -Math.PI / 2; // Start top

    for (let s of sides) {
        vertices.push({
            x: R * Math.cos(currentAngle),
            y: R * Math.sin(currentAngle)
        });
        const angleSubtended = 2 * Math.asin(s / (2 * R));
        currentAngle += angleSubtended;
    }

    return vertices;
}

function centerAndScaleVertices(vertices) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    vertices.forEach(v => {
        minX = Math.min(minX, v.x);
        maxX = Math.max(maxX, v.x);
        minY = Math.min(minY, v.y);
        maxY = Math.max(maxY, v.y);
    });

    const width = maxX - minX;
    const height = maxY - minY;
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const padding = 50;
    const scaleX = (canvas.width - 2 * padding) / width;
    const scaleY = (canvas.height - 2 * padding) / height;
    const scale = Math.min(scaleX, scaleY);

    const canvasCX = canvas.width / 2;
    const canvasCY = canvas.height / 2;

    for (let i = 0; i < vertices.length; i++) {
        vertices[i].x = canvasCX + (vertices[i].x - centerX) * scale;
        vertices[i].y = canvasCY + (vertices[i].y - centerY) * scale;
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';

    if (isCircle) {
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const radius = Math.min(canvas.width, canvas.height) / 3;

        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
    } else if (currentVertices.length > 0) {
        ctx.beginPath();
        ctx.moveTo(currentVertices[0].x, currentVertices[0].y);
        for (let i = 1; i < currentVertices.length; i++) {
            ctx.lineTo(currentVertices[i].x, currentVertices[i].y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Draw vertices
        ctx.fillStyle = '#818cf8';
        currentVertices.forEach(v => {
            ctx.beginPath();
            ctx.arc(v.x, v.y, 5, 0, 2 * Math.PI);
            ctx.fill();
        });
    }
}

function distance(p1, p2) {
    return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
}

function getAngle(p1, p2, p3) {
    const a = distance(p2, p3);
    const b = distance(p1, p2);
    const c = distance(p1, p3);
    let cosC = (a * a + b * b - c * c) / (2 * a * b);
    cosC = Math.max(-1, Math.min(1, cosC));
    return Math.acos(cosC) * (180 / Math.PI);
}

function calculateMetrics(customSides = null) {
    let perimeter = 0;
    let area = 0;

    if (isCircle) {
        perimeterValue.textContent = "2πr";
        areaValue.textContent = "πr²";
        return;
    }

    if (customSides) {
        perimeter = customSides.reduce((a, b) => a + b, 0);
    } else {
        for (let i = 0; i < currentVertices.length; i++) {
            perimeter += distance(currentVertices[i], currentVertices[(i + 1) % currentVertices.length]);
        }
    }

    let sum = 0;
    for (let i = 0; i < currentVertices.length; i++) {
        const v1 = currentVertices[i];
        const v2 = currentVertices[(i + 1) % currentVertices.length];
        sum += (v1.x * v2.y - v2.x * v1.y);
    }
    area = Math.abs(sum) / 2;

    if (customSides) {
        let unscaledVertices;
        if (customSides.length === 3) {
            unscaledVertices = constructTriangle(customSides);
        } else {
            unscaledVertices = constructCyclicPolygon(customSides);
        }

        let s = 0;
        for (let i = 0; i < unscaledVertices.length; i++) {
            const v1 = unscaledVertices[i];
            const v2 = unscaledVertices[(i + 1) % unscaledVertices.length];
            s += (v1.x * v2.y - v2.x * v1.y);
        }
        area = Math.abs(s) / 2;
    }

    perimeterValue.textContent = Math.round(perimeter * 100) / 100 + (customSides ? "" : " px");
    areaValue.textContent = Math.round(area * 100) / 100 + (customSides ? "" : " px²");
}

function classify() {
    classificationResult.innerHTML = '';
    shapeDescription.textContent = '';
    angleDetails.innerHTML = '';

    if (isCircle) {
        classificationResult.innerHTML = '<span class="classification-tag">Circle</span>';
        shapeDescription.textContent = shapeDefinitions["Circle"];
        angleDetails.innerHTML = '<p>Infinite sides, constant radius.</p>';
        return;
    }

    if (currentSides === 3) {
        classifyTriangle();
    } else if (currentSides === 4) {
        classifyQuadrilateral();
    } else {
        classificationResult.innerHTML = `<span class="classification-tag">${currentSides}-gon</span>`;
        if (isRegular()) {
            classificationResult.innerHTML += '<span class="classification-tag">Regular</span>';
            shapeDescription.textContent = shapeDefinitions["Regular Polygon"];
        } else {
            classificationResult.innerHTML += '<span class="classification-tag">Irregular</span>';
            shapeDescription.textContent = shapeDefinitions["Irregular Polygon"];
        }
    }
}

function isRegular() {
    const sides = [];
    for (let i = 0; i < currentVertices.length; i++) {
        sides.push(distance(currentVertices[i], currentVertices[(i + 1) % currentVertices.length]));
    }
    const firstSide = sides[0];
    const sidesEqual = sides.every(s => Math.abs(s - firstSide) < 1);

    const angles = [];
    for (let i = 0; i < currentVertices.length; i++) {
        const prev = currentVertices[(i - 1 + currentVertices.length) % currentVertices.length];
        const curr = currentVertices[i];
        const next = currentVertices[(i + 1) % currentVertices.length];
        angles.push(getAngle(prev, curr, next));
    }
    const firstAngle = angles[0];
    const anglesEqual = angles.every(a => Math.abs(a - firstAngle) < 1);

    return sidesEqual && anglesEqual;
}

function classifyTriangle() {
    const [p1, p2, p3] = currentVertices;
    const s1 = distance(p1, p2);
    const s2 = distance(p2, p3);
    const s3 = distance(p3, p1);

    const sides = [s1, s2, s3].sort((a, b) => a - b);

    let type = "";
    if (Math.abs(sides[0] - sides[2]) < 1) {
        type = "Equilateral";
    } else if (Math.abs(sides[0] - sides[1]) < 1 || Math.abs(sides[1] - sides[2]) < 1) {
        type = "Isosceles";
    } else {
        type = "Scalene";
    }

    const angles = [
        getAngle(p3, p1, p2),
        getAngle(p1, p2, p3),
        getAngle(p2, p3, p1)
    ];

    let angleType = "Acute";
    if (angles.some(a => Math.abs(a - 90) < 1)) {
        angleType = "Right";
    } else if (angles.some(a => a > 90)) {
        angleType = "Obtuse";
    }

    classificationResult.innerHTML = `
        <span class="classification-tag">${type}</span>
        <span class="classification-tag">${angleType}</span>
    `;

    // Combine definitions
    let desc = shapeDefinitions[type + " Triangle"] || "";
    // Add angle info if not redundant (Equilateral is always Acute)
    if (type !== "Equilateral") {
        desc += " " + (shapeDefinitions[angleType + " Triangle"] || "");
    }
    shapeDescription.textContent = desc;

    angleDetails.innerHTML = `
        <p>Angles: ${angles.map(a => Math.round(a) + '°').join(', ')}</p>
    `;
}

function classifyQuadrilateral() {
    const sides = [];
    for (let i = 0; i < 4; i++) {
        sides.push(distance(currentVertices[i], currentVertices[(i + 1) % 4]));
    }

    const isEquilateral = sides.every(s => Math.abs(s - sides[0]) < 1);

    const angles = [];
    for (let i = 0; i < 4; i++) {
        const prev = currentVertices[(i - 1 + 4) % 4];
        const curr = currentVertices[i];
        const next = currentVertices[(i + 1) % 4];
        angles.push(getAngle(prev, curr, next));
    }
    const isRectangular = angles.every(a => Math.abs(a - 90) < 1);

    let type = "Quadrilateral";
    if (isEquilateral && isRectangular) type = "Square";
    else if (isRectangular) type = "Rectangle";
    else if (isEquilateral) type = "Rhombus";

    classificationResult.innerHTML = `<span class="classification-tag">${type}</span>`;
    shapeDescription.textContent = shapeDefinitions[type] || shapeDefinitions["Quadrilateral"];

    angleDetails.innerHTML = `
        <p>Angles: ${angles.map(a => Math.round(a) + '°').join(', ')}</p>
    `;
}

// Initial draw
drawBtn.click();
