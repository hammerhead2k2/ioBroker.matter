import ChannelDetector from '@iobroker/type-detector';
import { TemperatureMeasurement } from '@matter/main/clusters';
import { AttributeId, ClusterId, type Endpoint } from '@matter/main';
import type { PairedNode } from '@project-chip/matter.js/device';
import { PropertyType } from '../../lib/devices/DeviceStateObject';
import type { DetectedDevice, DeviceOptions } from '../../lib/devices/GenericDevice';
import { Temperature } from '../../lib/devices/Temperature';
import { GenericElectricityDataDeviceToIoBroker } from './GenericElectricityDataDeviceToIoBroker';
import type { MatterAdapter } from '../../main';
import { EveWeatherCustomStates, type EveWeatherCustomStatesType } from './custom-states';

export class TemperatureSensorToIoBroker extends GenericElectricityDataDeviceToIoBroker<EveWeatherCustomStatesType> {
    readonly #ioBrokerDevice: Temperature;

    constructor(
        node: PairedNode,
        endpoint: Endpoint,
        rootEndpoint: Endpoint,
        adapter: MatterAdapter,
        endpointDeviceBaseId: string,
        deviceTypeName: string,
        defaultConnectionStateId: string,
        defaultName: string,
    ) {
        super(
            adapter,
            node,
            endpoint,
            rootEndpoint,
            endpointDeviceBaseId,
            deviceTypeName,
            defaultConnectionStateId,
            defaultName,
            EveWeatherCustomStates,
        );

        this.#ioBrokerDevice = new Temperature(
            { ...ChannelDetector.getPatterns().temperature, isIoBrokerDevice: false } as DetectedDevice,
            adapter,
            this.enableDeviceTypeStates(),
            EveWeatherCustomStates,
        );
    }

    temperatureFromMatter(value: number): number {
        return parseFloat((value / 100).toFixed(2));
    }

    protected enableDeviceTypeStates(): DeviceOptions {
        this.enableDeviceTypeStateForAttribute(PropertyType.Temperature, {
            endpointId: this.appEndpoint.number,
            clusterId: TemperatureMeasurement.id,
            attributeName: 'measuredValue',
            convertValue: value => this.temperatureFromMatter(value),
        });
        this.#enableEveCustomStates();
        return super.enableDeviceTypeStates();
    }

    /** Eve Weather reports the air pressure in the Eve vendor cluster on the temperature endpoint */
    #enableEveCustomStates(): void {
        const clusterId = ClusterId(0x130afc01);
        if (this.appEndpoint.maybeStateOf(`cluster$${clusterId.toString(16)}`) === undefined) {
            return;
        }
        this.enableCustomStateForAttribute('pressure', {
            endpointId: this.appEndpoint.number,
            clusterId,
            vendorSpecificAttributeId: AttributeId(0x130a0014), // float32, hPa
            pollAttribute: this.nodeBasicInformation.vendorId === 0x130a, // Only poll real Eve devices
            convertValue: (value: number | null) =>
                typeof value === 'number' ? Math.round(value * 10) / 10 : undefined,
        });
    }

    get ioBrokerDevice(): Temperature {
        return this.#ioBrokerDevice;
    }
}
