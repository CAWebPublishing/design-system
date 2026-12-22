<?php
namespace __PHP_NAMESPACE__\Modules\__COMPONENT_NAME__\ModuleTrait;

if ( ! defined( 'ABSPATH' ) ) {
	die( 'Direct access forbidden.' );
}

use ET\Builder\FrontEnd\Module\Style;
use ET\Builder\Packages\Module\Options\Text\TextStyle;

trait ModuleStylesTrait {

	/**
	 * Module styles function for __COMPONENT_NAME__ module.
	 *
	 * @since ??
	 *
	 * @param array $args {
	 *     An array of arguments.
	 *
	 *     @type string $id                       Module unique ID.
	 *     @type string $name                     Module name with namespace.
	 *     @type array  $attrs                    Module attributes.
	 *     @type array  $parentAttrs              Parent attrs.
	 *     @type array  $orderClass               Selector class name.
	 *     @type array  $parentOrderClass         Parent selector class name.
	 *     @type array  $wrapperOrderClass        Wrapper selector class name.
	 *     @type array  $settings                 Custom settings.
	 *     @type array  $state                    Attributes state.
	 *     @type string $mode                     Current mode.
	 *     @type object $elements                 ModuleElements instance.
	 *     @type array  $defaultPrintedStyleAttrs Default printed style attributes.
	 * }
	 */
	public static function module_styles( array $args ): void {
		$attrs    = $args['attrs'] ?? [];
		$elements = $args['elements'];
		$settings = $args['settings'] ?? [];

		$default_printed_style_attrs = $args['defaultPrintedStyleAttrs'] ?? [];

		Style::add(
			[
				'id'            => $args['id'],
				'name'          => $args['name'],
				'orderIndex'    => $args['orderIndex'],
				'storeInstance' => $args['storeInstance'],
				'styles'        => [
					// Module.
					$elements->style(
						[
							'attrName'   => 'module',
							'styleProps' => [
								'defaultPrintedStyleAttrs' => $default_printed_style_attrs['module']['decoration'] ?? [],
								'disabledOn'               => [
									'disabledModuleVisibility' => $settings['disabledModuleVisibility'] ?? null,
								],
								'advancedStyles'           => [
									[
										'componentName' => 'divi/text',
										'props'         => [
											'selector' => "{$args['orderClass']} .et_pb_module_inner",
											'attr'     => $attrs['module']['advanced']['text'] ?? [],
										],
									],
								],
							],
						]
					),__ELEMENT_STYLES_PHP__
				],
			]
		);
	}
}
