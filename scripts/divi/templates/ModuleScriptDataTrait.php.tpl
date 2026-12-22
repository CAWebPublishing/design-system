<?php
namespace __PHP_NAMESPACE__\Modules\__COMPONENT_NAME__\ModuleTrait;

if ( ! defined( 'ABSPATH' ) ) {
	die( 'Direct access forbidden.' );
}

trait ModuleScriptDataTrait {

	/**
	 * Set script data of __COMPONENT_NAME__ module.
	 *
	 * @since ??
	 *
	 * @param array $args {
	 *     An array of arguments.
	 *
	 *     @type string         $id            Module unique ID.
	 *     @type string         $name          Module name with namespace.
	 *     @type string         $selector      Module CSS selector.
	 *     @type array          $attrs         Module attributes.
	 *     @type int            $storeInstance The ID of instance where this block stored in BlockParserStore.
	 *     @type ModuleElements $elements      ModuleElements instance.
	 * }
	 */
	public static function module_script_data( array $args ): void {
		$elements = $args['elements'];

		// Element Script Data Options.
		$elements->script_data(
			[
				'attrName' => 'module',
			]
		);
	}
}
