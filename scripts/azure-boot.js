if (!process.env.PORT) process.env.PORT = "8080";
if (!process.env.HOSTNAME) process.env.HOSTNAME = "0.0.0.0";

require("./server.js");
