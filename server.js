require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
const PUERTO = process.env.PORT || 3000;

// Permite leer JSON en el cuerpo de las peticiones
app.use(express.json());

// Comprobación de que el servidor responde
app.get("/api/salud", (req, res) => {
    res.json({ estado: "ok", fecha: new Date().toISOString() });
});

// Frontend estático
app.use(express.static(path.join(__dirname, "public")));

// Cualquier ruta /api que no exista devuelve JSON, no HTML
app.use("/api", (req, res) => {
    res.status(404).json({ error: "Recurso no encontrado" });
});

app.listen(PUERTO, () => {
    console.log("Servidor en http://localhost:" + PUERTO);
});