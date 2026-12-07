import { natsWrapper } from "./nats-wrapper";
import PodCreatedListener from "./events/listeners/podCreatedListener";
import http from "http";
import { expirationQueue } from "./queues/expiration-queues";

const connect = async () => {
    // making sure that the enviromental variables exist 
    // so we dont have a errror and so we can use the exclamation mark later
    // to tall typescypt to not force the type check
    if (!process.env.NATS_URL) {
        throw new Error('NATS connection url not dffined') ;
    }
    if (!process.env.NATS_CLUSTER_ID) {
        throw new Error('NATS cluster id not diffined') ;
    }
    if (!process.env.NATS_CLIENT_ID) {
        throw new Error('NATS client id not diffined') ;
    }

    if (!process.env.REDIS_HOST) {
        throw new Error('REDIS HOST not defined')
    }
    try {

        await natsWrapper.connect(process.env.NATS_CLUSTER_ID , process.env.NATS_CLIENT_ID , {
            url : process.env.NATS_URL
        }) ;

        natsWrapper.client.on('close' , () => {
            console.log('NATS connection clossed') ;
            process.exit() ;
        })

        process.on('SIGINT' , () => natsWrapper.client.close()) ;
        process.on('SIGTERM' , () => natsWrapper.client.close()) ;
        
        new PodCreatedListener(natsWrapper.client).listen() ;

        const healthServer = http.createServer((request, response) => {
            if (request.url === "/healthz") {
                response.writeHead(200, { "content-type": "application/json" });
                response.end(JSON.stringify({ status: "ok" }));
                return;
            }
            if (request.url === "/readyz") {
                const redisReady = expirationQueue.client.status === "ready";
                const status = redisReady ? 200 : 503;
                response.writeHead(status, { "content-type": "application/json" });
                response.end(JSON.stringify({
                    status: redisReady ? "ok" : "not_ready",
                    checks: { nats: true, redis: redisReady },
                }));
                return;
            }
            response.writeHead(404);
            response.end();
        });
        healthServer.listen(Number(process.env.PORT) || 3000);

    } catch (error) {
        console.log(error)
    }
}
connect() ;