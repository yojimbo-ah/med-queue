import  Queue  from "bull";
import PodClosedPublisher from "../events/publishers/podClosedPublisher";
import { natsWrapper } from "../nats-wrapper";

interface Payload {
    podId : string ,
    id : string
}
// the data added in the queue should be of type Payload 
// just so typescript help us 
const expirationQueue = new Queue<Payload>('pod:expiration' , {
    redis : {
        host : process.env.REDIS_HOST
    }
})


expirationQueue.process(async(job) => {
    // job is similair to msg in node nats streaming 
    // this will publish the event back in the right time to close
    // the continer/pod after the timeToLive passes
    await new PodClosedPublisher(natsWrapper.client).publish({
        podId : job.data.podId ,
        id : job.data.id
    }) ;
})

export {expirationQueue}