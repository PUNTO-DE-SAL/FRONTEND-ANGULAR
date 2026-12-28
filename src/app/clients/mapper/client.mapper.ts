import { Data } from '@shared/interfaces/factiliza.interface';
import { Client, CreateClientRequest } from '../interfaces/client.interface';

export class ClientMapper {
  static fromDocument(
    documentNumber: string,
    kind: 'dni' | 'ruc',
    data: Data
  ): CreateClientRequest {
    const isDni = kind === 'dni';
    return {
      documentNumber,
      name: isDni ? data.nombres : data.nombre_o_razon_social,
      lastname: isDni
        ? `${data.apellido_paterno} ${data.apellido_materno}`
        : data.tipo_contribuyente || 'PERSONA JURIDICA',
      phone: '',
      email: '',
      department: data.departamento ?? '',
      province: data.provincia ?? '',
      district: data.distrito ?? '',
      completeAddress: (isDni ? data.direccion_completa : data.direccion) ?? '',
    };
  }

  static toCreateRequest(client: Client): CreateClientRequest {
    return {
      name: client.name ?? '',
      lastname: client.lastname ?? '',
      phone: client.phone ?? '',
      documentNumber: client.documentNumber ?? '',
      email: client.email ?? '',
      department: client.departament ?? '',
      province: client.province ?? '',
      district: client.district ?? '',
      completeAddress: client.completeAddress ?? '',
    };
  }

  /** Tiene un DNI o RUC que nadie consultó: en pagos hay que consultarlo antes de usarlo. */
  static needsLookup(client: Client): boolean {
    return !!client.documentNumber && !client.documentVerified;
  }

  /** El teléfono se escribe sin +51 y se guarda con él. */
  static toPhone(phone: string): string {
    const number = phone.trim();
    return !number || number.startsWith('+51') ? number : `+51${number}`;
  }

  static getFullName(client: Client): string {
    return `${client.name ?? ''} ${client.lastname ?? ''}`.trim();
  }

  static getDocumentLabel(client: Client): string {
    if (!client.documentNumber) return '—';
    return client.documentType
      ? `${client.documentType} ${client.documentNumber}`
      : client.documentNumber;
  }
}
