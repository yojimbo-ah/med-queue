import { Message , Stan } from "node-nats-streaming";
import { Subjects } from "../events/ticket-events";


interface Event {
    subject : Subjects ,
    data : any 
}


export  abstract class Listener<T extends Event> {
    abstract subject : T['subject'] ;
    abstract queueGroupName : string ;
    abstract onMessage (data : T['data'] , msg : Message) : Promise<void> ;
    protected client : Stan ;
    protected ackWait = 5 * 1000 ; 

    constructor(client : Stan) {
        this.client = client ;
    }

    subscriptionOptions() {
        return this.client.subscriptionOptions()
            .setDeliverAllAvailable()
            .setManualAckMode(true)
            .setAckWait(this.ackWait)
            .setDurableName(this.queueGroupName) ;
    }

    listen () : void {
        const subscribtion = this.client.subscribe(
            this.subject ,
            this.queueGroupName ,
            this.subscriptionOptions() ,
        )

        subscribtion.on('message' , (msg : Message) => {
            console.log(`
                    Message recieved ${this.subject} / ${this.queueGroupName}
                `)
            const parsedData = this.parseMessage(msg) ;

            this.onMessage(parsedData , msg) ;
        })
    }

    parseMessage(msg : Message) : any {
        let data = msg.getData() ;
        if (typeof data === 'string') {
            data = JSON.parse(data) ;
        }  else {
            // in case of buffer
            data = JSON.parse(data.toString('utf-8')) ;
        }
        return data ;
    }
}