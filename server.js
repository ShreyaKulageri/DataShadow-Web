const express = require("express");
const path = require("path");
const profileSummarySchema = require("./public/profile-schema");

const app = express();
const port = process.env.PORT || 3000;

app.disable("x-powered-by");
app.use(express.json({ limit: "1kb" }));
app.use(express.static(path.join(__dirname, "public"), {
  setHeaders(response, filePath) {
    if (filePath.endsWith(".js")) response.setHeader("Cache-Control", "no-store");
  }
}));

app.get("/api/health", (request, response) => {
  response.set("Cache-Control", "no-store");
  response.json({ status: "online" });
});

app.post(profileSummarySchema.endpoint, (request, response) => {
  const validation = profileSummarySchema.validate(request.body);
  if (!validation.valid) {
    return response.status(400).json({ error: validation.error });
  }

  response.set("Cache-Control", "no-store");
  response.json({
    status: "processed",
    receivedFields: profileSummarySchema.fields.length,
    profileCompleteness: request.body.profileCompleteness
  });
});

app.listen(port, () => {
  console.log(`DataShadow Web is running at http://localhost:${port}`);
});
