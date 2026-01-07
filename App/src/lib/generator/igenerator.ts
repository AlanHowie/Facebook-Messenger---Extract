import { MessageContext } from "../types";

export interface IGenerator {

    WriteHead();
    WriteMessage(message: MessageContext, messagePrev: MessageContext);
    WriteFoot();

}