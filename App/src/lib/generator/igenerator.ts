import { JSON_COLLECTION_DATA } from "../../html-processor";
import { MessageContext } from "../types";

export type GENERATOR_CONTEXT = {
    source_dir: string;
}

export type GENERATOR_HEAD = {
    conversition_name: string|null;
    conversition_name_img: string|null;
    conversition_owner_img: string|null;
    data:JSON_COLLECTION_DATA;
}

export interface IGenerator {

    WriteHead(head:GENERATOR_HEAD);
    WriteMessage(message: MessageContext, messagePrev: MessageContext, context: GENERATOR_CONTEXT);
    WriteFoot();

}