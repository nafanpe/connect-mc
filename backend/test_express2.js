import express from 'express';

const app = express();
app.use(express.json());

app.post('/', (req, res) => {
    console.log("req.body is:", req.body);
    res.json({ ok: true });
});

const server = app.listen(5001, async () => {
    try {
        const response = await fetch('http://localhost:5001/', {
            method: 'POST',
            headers: { 'Content-Type': 'text/html' },
            body: 'this is not valid json'
        });
        const text = await response.text();
        console.log("Status:", response.status);
    } catch (e) {
        console.error("Error:", e);
    } finally {
        server.close();
    }
});
