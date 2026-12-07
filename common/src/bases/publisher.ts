import { Stan  } from "node-nats-streaming";
import { Subjects } from "../events/ticket-events";


// must add all the events and also the events of the saga orchestrator

interface Event {
    subject : Subjects ,
    data : any
}

export abstract class Publisher<T extends Event> {
    abstract subject :T['subject']
    protected client : Stan

    constructor (client : Stan) {
        this.client = client ;
    }

    async publish (data : T['data']) : Promise<void> {
        return new Promise ((resolve , reject) => {
            let parsedData = JSON.stringify(data) ;
            this.client.publish(this.subject , parsedData , (err) => {
                if (err) {
                    return reject(err) ;
                }
                console.log('Event has been published' + this.subject) ;
                resolve()
            })

        })
    }
}

